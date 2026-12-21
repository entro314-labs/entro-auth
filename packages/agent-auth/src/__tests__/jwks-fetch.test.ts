import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryJwksCache } from "../utils/jwks-cache";
import {
	agentAuth,
	agentAuthClientPlugin,
	BASE,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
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
			const token = await signTestJWT({
				privateKey: junk.privateKey,
				subject: "x",
				issuer: "unknown-host",
				typ: "host+jwt",
				audience: BASE,
				kid: "k1",
				additionalClaims: {
					host_jwks_url: jwksUrl,
					agent_public_key: junk.publicKey,
				},
			});
			const forged = `${token.slice(0, token.lastIndexOf(".") + 1)}AAAA`;
			const res = await client.api("/agent/register", {
				method: "POST",
				headers: { authorization: `Bearer ${forged}` },
				body: JSON.stringify({ name: "x", mode: "autonomous" }),
			});
			expect(res.status).toBe(status);
		}
		expect(urls).toEqual([]);
	});

	it("of a new host verifies its own key, then keeps its JWKS URL for later", async () => {
		const { client, context } = await setup();
		const urls = stubFetch(() => new Response("{}", { status: 404 }));
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const res = await client.api("/agent/register", {
			method: "POST",
			headers: {
				authorization: `Bearer ${await signTestJWT({
					privateKey: host.privateKey,
					subject: iss,
					issuer: iss,
					typ: "host+jwt",
					audience: BASE,
					additionalClaims: {
						host_public_key: host.publicKey,
						host_jwks_url: "https://host.example.com/jwks.json",
						agent_public_key: (await generateTestKeypair()).publicKey,
					},
				})}`,
			},
			body: JSON.stringify({ name: "x", mode: "autonomous" }),
		});
		expect(res.ok).toBe(true);
		expect(urls).toEqual([]);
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
