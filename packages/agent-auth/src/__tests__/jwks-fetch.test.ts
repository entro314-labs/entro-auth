import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createJwksCacheProxy,
	createMemoryJwksCache,
} from "../utils/jwks-cache";
import {
	agentAuth,
	agentAuthClientPlugin,
	BASE,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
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
		// A URL on a private host is refused as written (400); a public one is
		// never fetched for a host the server does not know (401).
		for (const [jwksUrl, status] of [
			["https://127.0.0.2/jwks", 400],
			["https://host.example.com/jwks", 401],
		] as const) {
			const body = JSON.stringify({ name: "x", mode: "autonomous" });
			// Bound to this request, so only the signature is wrong.
			const token = await signTestJWT({
				privateKey: junk.privateKey,
				subject: "x",
				issuer: "unknown-host",
				typ: "host+jwt",
				audience: BASE,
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

	it("of a new host verifies its own key, then keeps its JWKS URL for later", async () => {
		const { client, context } = await setup();
		const host = await generateTestKeypair();
		const urls = stubFetch(() =>
			Response.json({ keys: [{ ...host.publicKey, kid: "k1" }] }),
		);
		const iss = await computeThumbprint(host.publicKey);
		const agentPublicKey = (await generateTestKeypair()).publicKey;
		const res = await client.jwtPost(
			"/agent/register",
			{ name: "x", mode: "autonomous" },
			(request) =>
				signTestJWT({
					privateKey: host.privateKey,
					subject: iss,
					issuer: iss,
					typ: "host+jwt",
					audience: BASE,
					request,
					additionalClaims: {
						host_public_key: host.publicKey,
						host_jwks_url: "https://host.example.com/jwks.json",
						agent_public_key: agentPublicKey,
					},
				}),
		);
		expect(res.ok).toBe(true);
		// Fetched once, after the JWT was verified with the inline key, to check
		// that the URL serves that key.
		expect(urls).toEqual(["https://host.example.com/jwks.json"]);
		const { host_id } = await json<{ host_id: string }>(res);
		const row = await context.adapter.findOne<{ jwksUrl: string | null }>({
			model: "agentHost",
			where: [{ field: "id", value: host_id }],
		});
		expect(row?.jwksUrl).toBe("https://host.example.com/jwks.json");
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
			expect(await cache.getKeyByKid(`https://${host}/jwks`, "k")).toBeNull();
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
			await cache.getKeyByKid("https://host.example.com/jwks", "k"),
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
			await cache.getKeyByKid("https://host.example.com/jwks", "k"),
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
		const pending = cache.getKeyByKid("https://host.example.com/jwks", "k");
		await vi.advanceTimersByTimeAsync(10_000);
		await expect(pending).resolves.toBeNull();
	});

	it("refetches for an unknown key id at most once a minute", async () => {
		const key = { kty: "OKP", crv: "Ed25519", x: "x", kid: "known" };
		const urls = stubFetch(
			() => new Response(JSON.stringify({ keys: [key] }), { status: 200 }),
		);
		const cache = createMemoryJwksCache();
		const url = "https://host.example.com/jwks";
		expect(await cache.getKeyByKid(url, "known")).toMatchObject({
			kid: "known",
		});
		for (let i = 0; i < 5; i++) {
			expect(await cache.getKeyByKid(url, `unknown-${i}`)).toBeNull();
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
		const ok = await createJwksCacheProxy().getKeys(url);
		expect(ok).toHaveLength(1);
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
				await cache.getKeyByKid("https://host.example.com/jwks", `k${i}`),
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
				await cache.getKeyByKid("https://host.example.com/jwks", `k${i}`),
			).toBeNull();
		}
		expect(urls).toHaveLength(1);
	});
});
