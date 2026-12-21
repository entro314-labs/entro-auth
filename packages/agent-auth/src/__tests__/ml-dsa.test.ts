import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { getTestInstance } from "entro-auth/test";
import { calculateJwkThumbprint } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentAuthOptions, AgentJWK } from "../types";
import { ML_DSA_ALGORITHMS, verifyJWT } from "../utils/crypto";
import type { BoundRequest, TestKeyAlgorithm } from "./helpers";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	computeThumbprint,
	createAgentJWT,
	createTestClient,
	expectError,
	generateTestKeypair,
	hostKeyProof,
	json,
	registerAgentViaJwksHost,
	rotateHostKeyBody,
	signTestJWT,
} from "./helpers";

/**
 * ML-DSA keys (JWK key type `AKP`) for hosts and agents, opt-in through
 * `allowedKeyAlgorithms`.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9964
 */

const CAPABILITIES = [{ name: "read_data", description: "Read user data" }];

async function setup(options?: Partial<AgentAuthOptions>) {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					capabilities: CAPABILITIES,
					defaultHostCapabilities: ["read_data"],
					...options,
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const { headers, user } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";
	const client = createTestClient((req) => t.auth.handler(req));

	const createHost = (publicKey: unknown) =>
		client.authedPost(
			"/host/create",
			{
				name: "Host",
				public_key: publicKey,
				default_capabilities: ["read_data"],
			},
			cookie,
		);

	return { t, client, cookie, userId: user.id, createHost };
}

async function discoveredAlgorithms(
	client: ReturnType<typeof createTestClient>,
) {
	const res = await client.api("/agent-configuration", { method: "GET" });
	return (await json<{ algorithms: string[] }>(res)).algorithms;
}

describe.each(["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"] as const)(
	"%s host and agent keys",
	(alg) => {
		it("are advertised, registered and verified", async () => {
			const { client, createHost } = await setup({
				allowedKeyAlgorithms: ["Ed25519", alg],
			});
			expect(await discoveredAlgorithms(client)).toEqual(["Ed25519", alg]);

			const hostKeypair = await generateTestKeypair(alg);
			const createRes = await createHost(hostKeypair.publicKey);
			expect(createRes.ok).toBe(true);
			const { hostId } = await json<{ hostId: string }>(createRes);

			const agentKeypair = await generateTestKeypair(alg);
			const { agentId, body } = await client.registerAgentViaHost({
				hostKeypair,
				agentKeypair,
				hostId,
				capabilities: ["read_data"],
			});
			expect(body.status).toBe("active");

			const res = await client.jwtGet("/agent/session", (request) =>
				createAgentJWT(agentKeypair.privateKey, agentId, { request }),
			);
			expect(res.ok).toBe(true);
			const session = await json<{ agent: { id: string } }>(res);
			expect(session.agent.id).toBe(agentId);

			// A JWT signed by another key of the same parameter set fails.
			const other = await generateTestKeypair(alg);
			await expectError(
				await client.jwtGet("/agent/session", (request) =>
					createAgentJWT(other.privateKey, agentId, { request }),
				),
				"invalid_jwt",
			);
		});
	},
);

describe("ML-DSA keys", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("are refused by a deployment that keeps the default algorithms", async () => {
		const { client, createHost } = await setup();
		expect(await discoveredAlgorithms(client)).toEqual(["Ed25519"]);

		const { publicKey } = await generateTestKeypair("ML-DSA-65");
		await expectError(await createHost(publicKey), "unsupported_algorithm");
	});

	it("are refused for a parameter set the deployment does not allow", async () => {
		const { createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const { publicKey } = await generateTestKeypair("ML-DSA-44");
		await expectError(await createHost(publicKey), "unsupported_algorithm");
	});

	it("are refused when they carry the private seed", async () => {
		const { createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const { privateKey } = await generateTestKeypair("ML-DSA-65");
		const body = await expectError(
			await createHost(privateKey),
			"invalid_public_key",
		);
		expect(body.message).toContain("private");
	});

	it("are refused when alg and kty disagree", async () => {
		const { createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const mlDsa = (await generateTestKeypair("ML-DSA-65")).publicKey;
		const ed25519 = (await generateTestKeypair()).publicKey;

		for (const key of [
			{ ...mlDsa, alg: "EdDSA" },
			{ ...mlDsa, alg: undefined },
			{ ...mlDsa, crv: "Ed25519" },
			{ ...ed25519, alg: "ML-DSA-65" },
			{ ...ed25519, kty: "AKP" },
			{ ...ed25519, kty: "EC" },
		]) {
			const res = await createHost(key);
			expect(res.ok).toBe(false);
			const body = await json<{ error: string }>(res);
			expect(["invalid_public_key", "unsupported_algorithm"]).toContain(
				body.error,
			);
		}
	});

	it("are refused, like any unknown key type, instead of being verified as EdDSA", async () => {
		const { createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const { publicKey } = await generateTestKeypair();
		await expectError(
			await createHost({ ...publicKey, kty: "XYZ" }),
			"invalid_public_key",
		);
	});

	/**
	 * An agent whose key the server reads from a JWKS that serves `servedKey`,
	 * on the origin of its host's own JWKS URL (where the host's key is served).
	 */
	async function registerJwksAgent(
		client: ReturnType<typeof createTestClient>,
		createHost: (publicKey: unknown) => Promise<Response>,
		t: Awaited<ReturnType<typeof setup>>["t"],
		servedKey: (keypair: {
			publicKey: AgentJWK;
			privateKey: AgentJWK;
		}) => AgentJWK,
	) {
		const hostKeypair = await generateTestKeypair();
		const { hostId } = await json<{ hostId: string }>(
			await createHost(hostKeypair.publicKey),
		);

		const agentKeypair = await generateTestKeypair("ML-DSA-65");
		const kid = await calculateJwkThumbprint(
			agentKeypair.publicKey as Parameters<typeof calculateJwkThumbprint>[0],
		);
		const jwksUrl = "https://agent.example.com/.well-known/jwks.json";
		const hostJwksUrl = "https://agent.example.com/host/jwks.json";
		const hostKid = await calculateJwkThumbprint(
			hostKeypair.publicKey as Parameters<typeof calculateJwkThumbprint>[0],
		);
		// The host's owner set its JWKS URL; the agent's is on the same origin.
		await (
			await t.auth.$context
		).adapter.update({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
			update: { jwksUrl: hostJwksUrl },
		});
		const fetchSpy = vi
			.spyOn(globalThis, "fetch")
			.mockImplementation(async (input) =>
				(input instanceof Request ? input.url : String(input)) === hostJwksUrl
					? Response.json({
							keys: [{ ...hostKeypair.publicKey, kid: hostKid }],
						})
					: new Response(
							JSON.stringify({ keys: [{ ...servedKey(agentKeypair), kid }] }),
							{ status: 200 },
						),
			);

		const regRes = await client.jwtPost(
			"/agent/register",
			{ name: "JWKS agent", capabilities: ["read_data"] },
			(request) =>
				signTestJWT({
					privateKey: hostKeypair.privateKey,
					subject: hostId,
					issuer: hostId,
					typ: "host+jwt",
					audience: API,
					kid: hostKid,
					request,
					additionalClaims: { agent_jwks_url: jwksUrl },
				}),
		);
		expect(regRes.ok).toBe(true);
		const { agent_id: agentId } = await json<{ agent_id: string }>(regRes);

		/** An agent JWT, made for `request` when it is sent as a bearer token. */
		const sign = (request?: BoundRequest) =>
			signTestJWT({
				privateKey: agentKeypair.privateKey,
				subject: agentId,
				audience: API,
				kid,
				request,
			});
		return { sign, jwksUrl, fetchSpy };
	}

	it("are read from a JWKS URL", async () => {
		const { t, client, createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const { sign, jwksUrl, fetchSpy } = await registerJwksAgent(
			client,
			createHost,
			t,
			(keypair) => keypair.publicKey,
		);

		const res = await client.jwtGet("/agent/session", sign);
		expect(res.ok).toBe(true);
		expect(fetchSpy).toHaveBeenCalledWith(jwksUrl, expect.anything());

		const introspected = await client.api("/agent/introspect", {
			method: "POST",
			body: JSON.stringify({
				token: await sign({ path: "/agent/session", method: "GET" }),
			}),
		});
		expect((await json<{ active: boolean }>(introspected)).active).toBe(true);
	});

	it("are refused from a JWKS that serves the private seed, and introspect as inactive", async () => {
		const { t, client, createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const { sign, fetchSpy } = await registerJwksAgent(
			client,
			createHost,
			t,
			(keypair) => keypair.privateKey,
		);

		await expectError(
			await client.jwtGet("/agent/session", sign),
			"invalid_public_key",
		);

		const introspected = await client.api("/agent/introspect", {
			method: "POST",
			body: JSON.stringify({
				token: await sign({ path: "/agent/session", method: "GET" }),
			}),
		});
		expect(introspected.status).toBe(200);
		expect(await json<{ active: boolean }>(introspected)).toEqual({
			active: false,
		});
		expect(fetchSpy).toHaveBeenCalled();
	});

	it("are refused from a host's JWKS by a deployment that keeps the default algorithms", async () => {
		const { t, client, userId } = await setup();
		const res = await registerAgentViaJwksHost({
			client,
			adapter: (await t.auth.$context).adapter,
			userId,
			hostKeypair: await generateTestKeypair("ML-DSA-65"),
		});
		expect(res.status).toBe(401);
		expect((await json<{ error: string }>(res)).error).toBe(
			"unsupported_algorithm",
		);
	});

	it("introspect as inactive from an agent's JWKS on a deployment that keeps the default algorithms", async () => {
		const { t, client, createHost } = await setup();
		const { sign } = await registerJwksAgent(
			client,
			createHost,
			t,
			(keypair) => keypair.publicKey,
		);
		const introspected = await client.api("/agent/introspect", {
			method: "POST",
			body: JSON.stringify({
				token: await sign({ path: "/agent/session", method: "GET" }),
			}),
		});
		expect(introspected.status).toBe(200);
		expect(await json<{ active: boolean }>(introspected)).toEqual({
			active: false,
		});
	});

	it("become the host's key thumbprint, under the same host id, when a host rotates to one", async () => {
		const { t, client, createHost } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
		});
		const oldKeypair = await generateTestKeypair();
		const { hostId } = await json<{ hostId: string }>(
			await createHost(oldKeypair.publicKey),
		);

		const newKeypair = await generateTestKeypair("ML-DSA-65");
		const rotation = await rotateHostKeyBody({
			current: oldKeypair,
			iss: hostId,
			next: newKeypair,
		});
		const rotateRes = await client.api("/host/rotate-key", {
			method: "POST",
			headers: { authorization: rotation.authorization },
			body: rotation.body,
		});
		expect(rotateRes.ok).toBe(true);
		// The host keeps its id; its key's thumbprint (kid) is the new key's.
		const { host_id: newHostId } = await json<{ host_id: string }>(rotateRes);
		expect(newHostId).toBe(hostId);
		const row = await (
			await t.auth.$context
		).adapter.findOne<{ kid: string }>({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
		});
		expect(row?.kid).toBe(
			await calculateJwkThumbprint(
				newKeypair.publicKey as Parameters<typeof calculateJwkThumbprint>[0],
			),
		);

		const agentKeypair = await generateTestKeypair();
		const { body } = await client.registerAgentViaHost({
			hostKeypair: newKeypair,
			agentKeypair,
			hostId: newHostId,
			capabilities: ["read_data"],
		});
		expect(body.status).toBe("active");
	});

	/**
	 * A host may register dynamically with the key inside its own JWT. A key
	 * whose curve is Ed25519 but whose `alg` names ML-DSA used to pass the
	 * curve check and be verified as EdDSA.
	 */
	it("refuse a dynamically registered host key whose alg contradicts its curve", async () => {
		const { client } = await setup({
			allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
			allowDynamicHostRegistration: true,
		});
		const hostKeypair = await generateTestKeypair();
		const contradictory = { ...hostKeypair.publicKey, alg: "ML-DSA-65" };
		const hostId = await calculateJwkThumbprint(
			hostKeypair.publicKey as Parameters<typeof calculateJwkThumbprint>[0],
		);
		const agentPublicKey = (await generateTestKeypair()).publicKey;
		const res = await client.jwtPost(
			"/agent/register",
			{ name: "Agent", capabilities: ["read_data"] },
			(request) =>
				signTestJWT({
					privateKey: hostKeypair.privateKey,
					subject: hostId,
					issuer: hostId,
					typ: "host+jwt",
					audience: API,
					request,
					additionalClaims: {
						host_public_key: contradictory,
						agent_public_key: agentPublicKey,
					},
				}),
		);
		expect(res.ok).toBe(false);
		const body = await json<{ error: string }>(res);
		expect(["invalid_public_key", "unsupported_algorithm"]).toContain(
			body.error,
		);
	});
});

describe("verifyJWT", () => {
	async function refusal(publicKey: AgentJWK, jwt: string) {
		try {
			await verifyJWT({
				jwt,
				publicKey,
				maxAge: 60,
				allowedAlgorithms: [...ML_DSA_ALGORITHMS, "Ed25519"],
			});
		} catch (error) {
			if (isAPIError(error)) return error.body;
			throw error;
		}
		return undefined;
	}

	it("verifies each key by the algorithm the key names", async () => {
		for (const alg of [
			"Ed25519",
			"ML-DSA-44",
			"ML-DSA-65",
			"ML-DSA-87",
		] satisfies TestKeyAlgorithm[]) {
			const { publicKey, privateKey } = await generateTestKeypair(alg);
			const jwt = await createAgentJWT(privateKey, "agent");
			const payload = await verifyJWT({
				jwt,
				publicKey,
				maxAge: 60,
				allowedAlgorithms: [...ML_DSA_ALGORITHMS, "Ed25519"],
			});
			expect(payload?.sub).toBe("agent");
		}
	});

	it("refuses keys it cannot resolve to one algorithm, instead of trying EdDSA", async () => {
		const ed25519 = await generateTestKeypair();
		const jwt = await createAgentJWT(ed25519.privateKey, "agent");

		for (const publicKey of [
			{ ...ed25519.publicKey, alg: "ML-DSA-65" },
			{ ...ed25519.publicKey, kty: "XYZ" },
			{ ...ed25519.publicKey, crv: "Ed25519", kty: "AKP" },
			{ kty: "oct", k: "c2VjcmV0" },
		]) {
			expect(await refusal(publicKey, jwt)).toMatchObject({
				error: expect.stringMatching(
					/^(invalid_public_key|unsupported_algorithm)$/,
				),
			});
		}
	});

	it("refuses an ML-DSA key whose parameter set the deployment does not list", async () => {
		const { publicKey, privateKey } = await generateTestKeypair("ML-DSA-65");
		const jwt = await createAgentJWT(privateKey, "agent");
		const error = await verifyJWT({
			jwt,
			publicKey,
			maxAge: 60,
			allowedAlgorithms: ["Ed25519", "ML-DSA-44"],
		}).catch((e: unknown) => (isAPIError(e) ? e.body : e));
		expect(error).toMatchObject({ error: "unsupported_algorithm" });
	});

	it("refuses an ML-DSA key that carries its private seed", async () => {
		const { privateKey } = await generateTestKeypair("ML-DSA-65");
		const jwt = await createAgentJWT(privateKey, "agent");
		expect(await refusal(privateKey, jwt)).toMatchObject({
			error: "invalid_public_key",
		});
	});
});
