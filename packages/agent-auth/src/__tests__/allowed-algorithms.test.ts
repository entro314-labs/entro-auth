import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentJWK } from "../types";
import {
	hostKeyProof,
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
 * A deployment accepts exactly the key algorithms its discovery document
 * lists, on every path that verifies a key: keys sent inline, carried in host
 * JWTs, stored, or read from a JWKS URL.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

const NOT_LISTED = ["Ed25519"];
const LISTED = ["Ed25519", "P-256"];

/** Serves each URL's keys, each key with its thumbprint as kid. */
function serveJwks(sets: Record<string, Keypair[]>) {
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = input instanceof Request ? input.url : String(input);
		const keys = await Promise.all(
			(sets[url] ?? []).map(async ({ publicKey }) => ({
				...publicKey,
				kid: await computeThumbprint(publicKey),
			})),
		);
		return new Response(JSON.stringify({ keys }), { status: 200 });
	});
}

async function setup(allowedKeyAlgorithms: string[]) {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowedKeyAlgorithms,
					allowDynamicHostRegistration: true,
					modes: ["delegated", "autonomous"],
					capabilities: [{ name: "read_data", description: "Read data" }],
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const { headers } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";

	/** A host whose keys the server reads from `jwksUrl`. */
	const jwksHost = async (jwksUrl: string) => {
		const res = await client.authedPost(
			"/host/create",
			{ name: "JWKS host", jwks_url: jwksUrl, default_capabilities: [] },
			cookie,
		);
		expect(res.ok).toBe(true);
		return (await json<{ hostId: string }>(res)).hostId;
	};

	const hostJWT = async (
		signer: Keypair,
		iss: string,
		claims?: Record<string, unknown>,
	) =>
		signTestJWT({
			privateKey: signer.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: BASE,
			kid: await computeThumbprint(signer.publicKey),
			additionalClaims: claims,
		});

	return { t, client, cookie, jwksHost, hostJWT };
}

async function errorOf(res: Response) {
	return (await json<{ error?: string }>(res)).error;
}

describe("allowedKeyAlgorithms on every verification path", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("register: a known host's JWKS key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, jwksHost, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const url = "https://host.example.com/jwks.json";
			serveJwks({ [url]: [host] });
			const hostId = await jwksHost(url);

			const res = await client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(host, hostId, {
						agent_public_key: (await generateTestKeypair()).publicKey,
					})}`,
				},
				body: JSON.stringify({ name: "Agent" }),
			});
			if (accepted) {
				expect(res.ok).toBe(true);
			} else {
				expect(res.status).toBe(401);
				expect(await errorOf(res)).toBe("unsupported_algorithm");
			}
			vi.restoreAllMocks();
		}
	});

	it("register: an unknown host's inline key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const res = await client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(
						host,
						await computeThumbprint(host.publicKey),
						{
							host_public_key: host.publicKey,
							agent_public_key: (await generateTestKeypair()).publicKey,
						},
					)}`,
				},
				body: JSON.stringify({ name: "Agent", mode: "autonomous" }),
			});
			if (accepted) {
				expect(res.ok).toBe(true);
			} else {
				expect(res.ok).toBe(false);
				expect(await errorOf(res)).toBe("unsupported_algorithm");
			}
		}
	});

	it("register: an unknown host's JWKS key is never fetched before its JWT is verified", async () => {
		// A host the server does not know must carry its key in the JWT; a JWKS
		// URL alone is refused without a fetch, listed algorithm or not.
		for (const allowed of [NOT_LISTED, LISTED]) {
			const { client, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const url = "https://dynamic.example.com/jwks.json";
			serveJwks({ [url]: [host] });
			const res = await client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(
						host,
						await computeThumbprint(host.publicKey),
						{
							host_jwks_url: url,
							agent_public_key: (await generateTestKeypair()).publicKey,
						},
					)}`,
				},
				body: JSON.stringify({ name: "Agent", mode: "autonomous" }),
			});
			expect(res.status).toBe(401);
			expect(globalThis.fetch).not.toHaveBeenCalled();
			vi.restoreAllMocks();
		}
	});

	it("claim: a known host's JWKS key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, jwksHost, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const url = "https://claim.example.com/jwks.json";
			serveJwks({ [url]: [host] });
			const hostId = await jwksHost(url);

			const res = await client.api("/agent/claim", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(host, hostId)}`,
				},
				body: JSON.stringify({ agent_id: "no-such-agent" }),
			});
			if (accepted) {
				// Past host authentication: the agent lookup answers.
				expect(await errorOf(res)).toBe("agent_not_found");
			} else {
				expect(res.status).toBe(401);
				expect(await errorOf(res)).toBe("unsupported_algorithm");
			}
			vi.restoreAllMocks();
		}
	});

	it("host/rotate-key: the current JWKS key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, jwksHost, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const url = "https://rotate.example.com/jwks.json";
			serveJwks({ [url]: [host] });
			const hostId = await jwksHost(url);

			const res = await client.api("/host/rotate-key", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(host, hostId)}`,
				},
				body: JSON.stringify({
					proof: await hostKeyProof(
						await generateTestKeypair(),
						await computeThumbprint(host.publicKey),
					),
				}),
			});
			if (accepted) {
				expect(res.ok).toBe(true);
			} else {
				expect(res.status).toBe(401);
				expect(await errorOf(res)).toBe("unsupported_algorithm");
			}
			vi.restoreAllMocks();
		}
	});

	it("introspect and agent JWTs: an agent's JWKS key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, cookie, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair();
			const created = await client.authedPost(
				"/host/create",
				{ name: "Host", public_key: host.publicKey, default_capabilities: [] },
				cookie,
			);
			const { hostId } = await json<{ hostId: string }>(created);

			const agent = await generateTestKeypair("P-256");
			const url = "https://agent.example.com/jwks.json";
			serveJwks({ [url]: [agent] });
			const regRes = await client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await hostJWT(host, hostId, {
						agent_jwks_url: url,
					})}`,
				},
				body: JSON.stringify({ name: "JWKS agent" }),
			});
			expect(regRes.ok).toBe(true);
			const { agent_id: agentId } = await json<{ agent_id: string }>(regRes);

			const agentJWT = async () =>
				signTestJWT({
					privateKey: agent.privateKey,
					subject: agentId,
					audience: BASE,
					kid: await computeThumbprint(agent.publicKey),
				});

			const introspected = await client.api("/agent/introspect", {
				method: "POST",
				body: JSON.stringify({ token: await agentJWT() }),
			});
			expect(introspected.status).toBe(200);
			expect((await json<{ active: boolean }>(introspected)).active).toBe(
				accepted,
			);

			const session = await client.api("/agent/session", {
				method: "GET",
				headers: { authorization: `Bearer ${await agentJWT()}` },
			});
			if (accepted) {
				expect(session.ok).toBe(true);
			} else {
				expect(session.status).toBe(401);
				expect(await errorOf(session)).toBe("unsupported_algorithm");
			}
			vi.restoreAllMocks();
		}
	});
});
