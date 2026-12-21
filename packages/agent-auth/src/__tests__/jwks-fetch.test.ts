import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createJwksCacheProxy,
	createMemoryJwksCache,
} from "../utils/jwks-cache";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
	insertJwksHost,
	json,
	signTestJWT,
} from "./helpers";

/**
 * The server fetches a JWKS only for a host or agent registered with that URL,
 * only from a public HTTPS host, under one deadline that covers the body, with
 * a streamed size cap, and at most once a minute for a key id it does not know.
 */

function stubFetch(respond: (url: string) => Response | Promise<Response>) {
	const urls: string[] = [];
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = input instanceof Request ? input.url : String(input);
		urls.push(url);
		return respond(url);
	});
	return urls;
}

async function setup() {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					modes: ["delegated", "autonomous"],
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	return {
		t,
		client: createTestClient((req) => t.auth.handler(req)),
		context: await t.auth.$context,
	};
}

describe("registration", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("does not fetch a JWKS URL named in a host JWT nobody verified", async () => {
		const { client } = await setup();
		const urls = stubFetch(() => new Response("{}", { status: 404 }));
		const junk = await generateTestKeypair();
		// A JWKS URL is refused on registration as written (400), on a private
		// host or a public one, before the signature is checked.
		for (const [jwksUrl, status] of [
			["https://127.0.0.2/jwks", 400],
			["https://host.example.com/jwks", 400],
		] as const) {
			const body = JSON.stringify({ name: "x", mode: "autonomous" });
			// Bound to this request, so only the signature is wrong.
			const token = await signTestJWT({
				privateKey: junk.privateKey,
				subject: "x",
				issuer: "unknown-host",
				typ: "host+jwt",
				audience: API,
				kid: "k1",
				request: { path: "/agent/register", method: "POST", body },
				additionalClaims: {
					host_jwks_url: jwksUrl,
					agent_public_key: junk.publicKey,
				},
			});
			const forged = `${token.slice(0, token.lastIndexOf(".") + 1)}AAAA`;
			const res = await client.api("/agent/register", {
				method: "POST",
				headers: { authorization: `Bearer ${forged}` },
				body,
			});
			expect(res.status).toBe(status);
		}
		expect(urls).toEqual([]);
	});

	it("of a new host refuses a JWKS URL, and fetches nothing", async () => {
		const { client, context } = await setup();
		const host = await generateTestKeypair();
		const urls = stubFetch(() =>
			Response.json({ keys: [{ ...host.publicKey, kid: "k1" }] }),
		);
		const iss = await computeThumbprint(host.publicKey);
		const agentPublicKey = (await generateTestKeypair()).publicKey;
		const register = (claims: Record<string, unknown>) =>
			client.jwtPost(
				"/agent/register",
				{ name: "x", mode: "autonomous" },
				(request) =>
					signTestJWT({
						privateKey: host.privateKey,
						subject: iss,
						issuer: iss,
						typ: "host+jwt",
						audience: API,
						request,
						additionalClaims: {
							host_public_key: host.publicKey,
							agent_public_key: agentPublicKey,
							...claims,
						},
					}),
			);
		// Even one that serves the key that signed the JWT.
		const res = await register({
			host_jwks_url: "https://host.example.com/jwks.json",
		});
		expect(res.status).toBe(400);
		expect((await json<{ message: string }>(res)).message).toMatch(
			/host_jwks_url/,
		);
		expect(urls).toEqual([]);
		expect(
			await context.adapter.findOne({
				model: "agentHost",
				where: [{ field: "kid", value: iss }],
			}),
		).toBeNull();

		// The same registration without it creates the host, with no JWKS URL.
		const ok = await register({});
		expect(ok.status).toBe(200);
		const row = await context.adapter.findOne<{ jwksUrl: string | null }>({
			model: "agentHost",
			where: [{ field: "kid", value: iss }],
		});
		expect(row?.jwksUrl ?? null).toBeNull();
	});

	it("accepts an agent JWKS URL only on the origin of its host's own JWKS URL", async () => {
		const { t, client, context } = await setup();
		const { user } = await t.signInWithTestUser();
		const host = await generateTestKeypair();
		const agent = await generateTestKeypair();
		const hostKid = await computeThumbprint(host.publicKey);
		const agentKid = await computeThumbprint(agent.publicKey);
		const hostJwks = "https://keys.example.com/host/jwks.json";
		const sameOrigin = "https://keys.example.com/agents/a1/jwks.json";
		const urls = stubFetch((url) =>
			Response.json({
				keys:
					url === hostJwks
						? [{ ...host.publicKey, kid: hostKid }]
						: [{ ...agent.publicKey, kid: agentKid }],
			}),
		);
		const jwksHostId = await insertJwksHost(context.adapter, {
			userId: user.id,
			jwksUrl: hostJwks,
		});
		const register = (
			hostId: string,
			agentJwksUrl: string,
			kid: string | undefined,
			claims: Record<string, unknown> = {},
		) =>
			client.jwtPost("/agent/register", { name: "jwks agent" }, (request) =>
				signTestJWT({
					privateKey: host.privateKey,
					subject: hostId,
					issuer: hostId,
					typ: "host+jwt",
					audience: API,
					kid,
					request,
					additionalClaims: { agent_jwks_url: agentJwksUrl, ...claims },
				}),
			);

		// A host with no JWKS URL of its own names none for its agents.
		const created = await client.authedPost(
			"/host/create",
			{ name: "inline", public_key: host.publicKey },
			(await t.signInWithTestUser()).headers.get("cookie") ?? "",
		);
		const { hostId: inlineHostId } = await json<{ hostId: string }>(created);
		const inline = await register(inlineHostId, sameOrigin, undefined);
		expect(inline.status).toBe(400);

		// Another origin than the host's JWKS URL.
		const elsewhere = await register(
			jwksHostId,
			"https://other.example.com/agents/a1/jwks.json",
			hostKid,
		);
		expect(elsewhere.status).toBe(400);
		expect(urls).not.toContain("https://other.example.com/agents/a1/jwks.json");

		// A self-registering host names none either.
		const iss = await computeThumbprint(agent.publicKey);
		const selfRegistered = await client.jwtPost(
			"/agent/register",
			{ name: "x", mode: "autonomous" },
			(request) =>
				signTestJWT({
					privateKey: agent.privateKey,
					subject: iss,
					issuer: iss,
					typ: "host+jwt",
					audience: API,
					request,
					additionalClaims: {
						host_public_key: agent.publicKey,
						agent_jwks_url: sameOrigin,
					},
				}),
		);
		expect(selfRegistered.status).toBe(400);

		// The host's own origin: registered, and the agent authenticates at
		// once, though both key sets come from one origin within a minute.
		const ok = await register(jwksHostId, sameOrigin, hostKid);
		const out = await json<{ agent_id: string }>(ok);
		expect(ok.status, JSON.stringify(out)).toBe(200);
		const status = await client.jwtGet(
			`/agent/status?agent_id=${out.agent_id}`,
			(request) =>
				signTestJWT({
					privateKey: agent.privateKey,
					subject: out.agent_id,
					audience: API,
					kid: agentKid,
					request,
				}),
		);
		expect(status.status).toBe(200);
		expect(urls).toEqual([hostJwks, sameOrigin]);
	});

	it("refuses a JWKS URL on a host that is not public", async () => {
		const { t, client } = await setup();
		const { headers } = await t.signInWithTestUser();
		const res = await client.authedPost(
			"/host/create",
			{ name: "jwks", jwks_url: "https://10.0.0.1/jwks.json" },
			headers.get("cookie") ?? "",
		);
		expect(res.status).toBe(400);
	});
});

/** A JWKS cache on a secondary storage held in one map, with expiry. */
function secondaryCache() {
	const store = new Map<string, { value: string; expiresAt: number }>();
	const read = (key: string) => {
		const entry = store.get(key);
		if (!entry || entry.expiresAt <= Date.now()) return null;
		return entry.value;
	};
	const cache = createJwksCacheProxy();
	cache.useSecondaryStorage({
		get: async (key) => read(key),
		set: async (key, value, ttl) => {
			store.set(key, { value, expiresAt: Date.now() + (ttl ?? 3600) * 1000 });
		},
		delete: async (key) => {
			store.delete(key);
		},
		getAndDelete: async (key) => {
			const value = read(key);
			store.delete(key);
			return value;
		},
		increment: async (key, ttl) => {
			const next = Number(read(key) ?? 0) + 1;
			const kept = store.get(key);
			store.set(key, {
				value: String(next),
				expiresAt:
					kept && kept.expiresAt > Date.now()
						? kept.expiresAt
						: Date.now() + (ttl ?? 3600) * 1000,
			});
			return next;
		},
	});
	return cache;
}

describe("the JWKS cache", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it("fetches nothing from a host that is not public", async () => {
		const urls = stubFetch(() => new Response("{}"));
		const cache = createMemoryJwksCache();
		for (const host of [
			"127.0.0.2",
			"[::ffff:127.0.0.1]",
			"0.1.2.3",
			"100.64.0.1",
			"[::1]",
		]) {
			expect(
				await cache.getKeyByKid(`https://${host}/jwks`, "k", "host:test"),
			).toBeNull();
		}
		expect(urls).toEqual([]);
	});

	it("does not follow a redirect to a host that is not public", async () => {
		const urls = stubFetch(
			() =>
				new Response(null, {
					status: 302,
					headers: { location: "https://127.0.0.1/jwks" },
				}),
		);
		const cache = createMemoryJwksCache();
		expect(
			await cache.getKeyByKid(
				"https://host.example.com/jwks",
				"k",
				"host:test",
			),
		).toBeNull();
		expect(urls).toEqual(["https://host.example.com/jwks"]);
	});

	it("stops reading a body larger than 1 MiB that announces no length", async () => {
		let pulled = 0;
		stubFetch(
			() =>
				new Response(
					new ReadableStream<Uint8Array>({
						pull(controller) {
							pulled += 1;
							controller.enqueue(new Uint8Array(64 * 1024).fill(32));
							if (pulled > 64) controller.close();
						},
					}),
				),
		);
		const cache = createMemoryJwksCache();
		expect(
			await cache.getKeyByKid(
				"https://host.example.com/jwks",
				"k",
				"host:test",
			),
		).toBeNull();
		expect(pulled).toBeLessThan(40);
	});

	it("gives up when the body does not arrive within the deadline", async () => {
		vi.useFakeTimers();
		stubFetch(
			() =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(new TextEncoder().encode('{"keys":['));
						},
					}),
				),
		);
		const cache = createMemoryJwksCache();
		const pending = cache.getKeyByKid(
			"https://host.example.com/jwks",
			"k",
			"host:test",
		);
		await vi.advanceTimersByTimeAsync(10_000);
		await expect(pending).resolves.toBeNull();
	});

	it("fetches at most four new key sets a minute from one origin for one requester, whatever their paths", async () => {
		const urls = stubFetch(() => Response.json({ keys: [] }));
		const cache = createMemoryJwksCache();
		for (let i = 0; i < 10; i++) {
			await cache.getKeys(
				`https://host.example.com/jwks/${i}?v=${i}`,
				"host:test",
			);
		}
		expect(urls).toHaveLength(4);
		// Another origin (here another port) has its own budget.
		await cache.getKeys("https://host.example.com:8443/jwks", "host:test");
		expect(urls).toHaveLength(5);
	});

	it("gives each requester its own budget on an origin, under a ceiling of 60 a minute", async () => {
		for (const cache of [createMemoryJwksCache(), secondaryCache()]) {
			const urls = stubFetch(() => Response.json({ keys: [] }));
			for (let r = 0; r < 20; r++) {
				for (let i = 0; i < 5; i++) {
					await cache.getKeys(
						`https://host.example.com/r${r}/${i}`,
						`user:${r}`,
					);
				}
			}
			// Four for each of the first fifteen requesters, then the ceiling.
			expect(urls).toHaveLength(60);
			vi.restoreAllMocks();
		}
	});

	it("still refreshes a key set it has fetched before when new URLs have spent its origin's budget", async () => {
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		try {
			const key = { kty: "OKP", crv: "Ed25519", x: "x", kid: "known" };
			const urls = stubFetch((url) =>
				url.endsWith("/known")
					? Response.json({ keys: [key] })
					: new Response("no", { status: 404 }),
			);
			const known = "https://host.example.com/known";
			for (const cache of [createMemoryJwksCache(), secondaryCache()]) {
				urls.length = 0;
				expect(await cache.getKeys(known, "host:test")).toHaveLength(1);
				// The cached set goes stale.
				vi.setSystemTime(Date.now() + 6 * 60_000);
				for (let i = 0; i < 4; i++) {
					await cache.getKeys(`https://host.example.com/new/${i}`, "host:test");
				}
				// A fifth new URL is not fetched; the known one is refreshed.
				await cache.getKeys("https://host.example.com/new/4", "host:test");
				expect(await cache.getKeys(known, "host:test")).toHaveLength(1);
				expect(urls.filter((u) => u === known)).toHaveLength(2);
				expect(urls).not.toContain("https://host.example.com/new/4");
			}
		} finally {
			vi.useRealTimers();
		}
	});

	it("fetches at most four new key sets a minute from one origin for one requester across instances sharing storage", async () => {
		const urls = stubFetch(() => Response.json({ keys: [] }));
		const store = new Map<string, string>();
		const storage = {
			get: async (key: string) => store.get(key) ?? null,
			set: async (key: string, value: string) => {
				store.set(key, value);
			},
			delete: async (key: string) => {
				store.delete(key);
			},
			getAndDelete: async (key: string) => {
				const value = store.get(key) ?? null;
				store.delete(key);
				return value;
			},
			increment: async (key: string) => {
				const next = Number(store.get(key) ?? 0) + 1;
				store.set(key, String(next));
				return next;
			},
		};
		for (let i = 0; i < 10; i++) {
			const cache = createJwksCacheProxy();
			cache.useSecondaryStorage(storage);
			await cache.getKeys(`https://host.example.com/jwks/${i}`, "host:test");
		}
		expect(urls).toHaveLength(4);
	});

	it("refetches for an unknown key id at most once a minute", async () => {
		const key = { kty: "OKP", crv: "Ed25519", x: "x", kid: "known" };
		const urls = stubFetch(
			() => new Response(JSON.stringify({ keys: [key] }), { status: 200 }),
		);
		const cache = createMemoryJwksCache();
		const url = "https://host.example.com/jwks";
		expect(await cache.getKeyByKid(url, "known", "host:test")).toMatchObject({
			kid: "known",
		});
		for (let i = 0; i < 5; i++) {
			expect(
				await cache.getKeyByKid(url, `unknown-${i}`, "host:test"),
			).toBeNull();
		}
		expect(urls).toHaveLength(1);
	});
});

describe("setting a JWKS URL", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("needs a proof signed by a key the URL serves", async () => {
		const { t, client } = await setup();
		const { headers, user } = await t.signInWithTestUser();
		const cookie = headers.get("cookie") ?? "";
		const host = await generateTestKeypair();
		const url = "https://host.example.com/jwks.json";
		let served: unknown[] = [];
		const urls = stubFetch(() => Response.json({ keys: served }));
		const create = (body: Record<string, unknown>) =>
			client.api("/host/create", {
				method: "POST",
				headers: { cookie },
				body: JSON.stringify({ name: "jwks", jwks_url: url, ...body }),
			});

		// No proof: refused before anything is fetched.
		expect((await create({})).status).toBe(400);
		expect(urls).toEqual([]);

		// A proof, but the URL does not serve that key.
		expect(
			(await create({ proof: await hostKeyProof(host, user.id) })).status,
		).toBe(400);

		served = [{ ...host.publicKey, kid: "k1" }];
		vi.restoreAllMocks();
		stubFetch(() => Response.json({ keys: served }));
		const ok = await createJwksCacheProxy().getKeys(url, "host:test");
		expect(ok).toHaveLength(1);
	});
});

describe("a shared JWKS origin", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("serves a tenant's valid key set while another user spends their budget on junk URLs", async () => {
		const { t, client } = await setup();
		const SHARED = "https://keys.shared.example";
		const victimKey = await generateTestKeypair();
		const victimUrl = `${SHARED}/tenants/victim.json`;
		const urls = stubFetch(async (url) =>
			url === victimUrl
				? Response.json({
						keys: [
							{
								...victimKey.publicKey,
								kid: await computeThumbprint(victimKey.publicKey),
							},
						],
					})
				: new Response("not found", { status: 404 }),
		);
		const signUp = async (email: string) => {
			await t.client.signUp.email({
				email,
				password: "password1234",
				name: email,
			});
			const signedIn = await t.signInWithUser(email, "password1234");
			return {
				cookie: signedIn.headers.get("cookie") ?? "",
				id: signedIn.res.user.id,
			};
		};
		const attacker = await signUp("mallory@example.com");
		const victim = await signUp("tenant@example.com");
		const create = async (
			user: { cookie: string; id: string },
			key: Awaited<ReturnType<typeof generateTestKeypair>>,
			jwksUrl: string,
		) =>
			client.api("/host/create", {
				method: "POST",
				headers: { cookie: user.cookie },
				body: JSON.stringify({
					name: "jwks",
					jwks_url: jwksUrl,
					proof: await hostKeyProof(key, user.id),
				}),
			});

		for (let i = 0; i < 10; i++) {
			const junk = await create(
				attacker,
				await generateTestKeypair(),
				`${SHARED}/junk/${i}.json`,
			);
			expect(junk.status).toBe(400);
		}
		// The attacker's own budget on the origin is spent...
		expect(urls.filter((u) => u.includes("/junk/"))).toHaveLength(4);
		// ...and the tenant's valid key set is still fetched.
		const ok = await create(victim, victimKey, victimUrl);
		expect(ok.status, JSON.stringify(await json(ok.clone()))).toBe(200);
		expect(urls).toContain(victimUrl);
	});
});

describe("a JWKS that cannot be fetched", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("is not fetched again for a minute, however many requests name it", async () => {
		const urls = stubFetch(() => new Response("down", { status: 500 }));
		const cache = createMemoryJwksCache();
		for (let i = 0; i < 5; i++) {
			expect(
				await cache.getKeyByKid(
					"https://host.example.com/jwks",
					`k${i}`,
					"host:test",
				),
			).toBeNull();
		}
		expect(urls).toHaveLength(1);
	});

	it("is not fetched again for a minute across instances sharing storage", async () => {
		const urls = stubFetch(() => new Response("down", { status: 500 }));
		const store = new Map<string, string>();
		const storage = {
			get: async (key: string) => store.get(key) ?? null,
			set: async (key: string, value: string) => {
				store.set(key, value);
			},
			delete: async (key: string) => {
				store.delete(key);
			},
			getAndDelete: async (key: string) => {
				const value = store.get(key) ?? null;
				store.delete(key);
				return value;
			},
			increment: async (key: string) => {
				const next = Number(store.get(key) ?? 0) + 1;
				store.set(key, String(next));
				return next;
			},
		};
		for (let i = 0; i < 3; i++) {
			const cache = createJwksCacheProxy();
			cache.useSecondaryStorage(storage);
			expect(
				await cache.getKeyByKid(
					"https://host.example.com/jwks",
					`k${i}`,
					"host:test",
				),
			).toBeNull();
		}
		expect(urls).toHaveLength(1);
	});
});
