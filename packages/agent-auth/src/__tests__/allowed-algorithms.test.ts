import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentJWK } from "../types";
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
import type { BoundRequest } from "./helpers";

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
	const { headers, user } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";

	/** A host whose keys the server reads from `jwksUrl`. */
	const jwksHost = async (jwksUrl: string) =>
		insertJwksHost((await t.auth.$context).adapter, {
			userId: user.id,
			jwksUrl,
		});

	/** A host JWT made for the request it is sent with. */
	const hostJWT =
		(signer: Keypair, iss: string, claims?: Record<string, unknown>) =>
		async (request: BoundRequest) =>
			signTestJWT({
				privateKey: signer.privateKey,
				subject: iss,
				issuer: iss,
				typ: "host+jwt",
				audience: API,
				kid: await computeThumbprint(signer.publicKey),
				request,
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

			const res = await client.jwtPost(
				"/agent/register",
				{ name: "Agent" },
				hostJWT(host, hostId, {
					agent_public_key: (await generateTestKeypair()).publicKey,
				}),
			);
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
			const res = await client.jwtPost(
				"/agent/register",
				{ name: "Agent", mode: "autonomous" },
				hostJWT(host, await computeThumbprint(host.publicKey), {
					host_public_key: host.publicKey,
					agent_public_key: (await generateTestKeypair()).publicKey,
				}),
			);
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
		// URL on registration is refused (400) without a fetch, listed
		// algorithm or not.
		for (const allowed of [NOT_LISTED, LISTED]) {
			const { client, hostJWT } = await setup([...allowed]);
			const host = await generateTestKeypair("P-256");
			const url = "https://dynamic.example.com/jwks.json";
			serveJwks({ [url]: [host] });
			const res = await client.jwtPost(
				"/agent/register",
				{ name: "Agent", mode: "autonomous" },
				hostJWT(host, await computeThumbprint(host.publicKey), {
					host_jwks_url: url,
					agent_public_key: (await generateTestKeypair()).publicKey,
				}),
			);
			expect(res.status).toBe(400);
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

			const res = await client.jwtPost(
				"/agent/claim",
				{ agent_id: "no-such-agent" },
				hostJWT(host, hostId),
			);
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

	it("host/rotate-key: a host whose keys come from a JWKS rotates them there", async () => {
		// Rotation replaces a stored key; a JWKS host publishes its new key at
		// its URL instead, so the endpoint refuses it before any key is used.
		const { client, jwksHost, hostJWT } = await setup(LISTED);
		const host = await generateTestKeypair("P-256");
		const url = "https://rotate.example.com/jwks.json";
		serveJwks({ [url]: [host] });
		const hostId = await jwksHost(url);
		const res = await client.jwtPost(
			"/host/rotate-key",
			{},
			hostJWT(host, hostId),
		);
		expect(res.status).toBe(400);
	});

	it("introspect and agent JWTs: an agent's JWKS key", async () => {
		for (const [allowed, accepted] of [
			[NOT_LISTED, false],
			[LISTED, true],
		] as const) {
			const { client, jwksHost, hostJWT } = await setup([...allowed]);
			// The agent's JWKS URL is on the origin of its host's own.
			const host = await generateTestKeypair();
			const hostUrl = "https://agent.example.com/host/jwks.json";
			const hostId = await jwksHost(hostUrl);

			const agent = await generateTestKeypair("P-256");
			const url = "https://agent.example.com/jwks.json";
			serveJwks({ [hostUrl]: [host], [url]: [agent] });
			const regRes = await client.jwtPost(
				"/agent/register",
				{ name: "JWKS agent" },
				hostJWT(host, hostId, { agent_jwks_url: url }),
			);
			expect(regRes.ok).toBe(true);
			const { agent_id: agentId } = await json<{ agent_id: string }>(regRes);

			const agentJWT = async (request?: BoundRequest) =>
				signTestJWT({
					privateKey: agent.privateKey,
					subject: agentId,
					audience: API,
					kid: await computeThumbprint(agent.publicKey),
					request,
				});

			const introspected = await client.api("/agent/introspect", {
				method: "POST",
				body: JSON.stringify({
					token: await agentJWT({ path: "/agent/session", method: "GET" }),
				}),
			});
			expect(introspected.status).toBe(200);
			expect((await json<{ active: boolean }>(introspected)).active).toBe(
				accepted,
			);

			const session = await client.jwtGet("/agent/session", agentJWT);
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
