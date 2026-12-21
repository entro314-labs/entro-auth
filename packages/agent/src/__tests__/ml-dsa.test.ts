import { agentAuth } from "@entro-auth/agent-auth";
import { getTestInstance } from "entro-auth/test";
import {
	calculateJwkThumbprint,
	decodeProtectedHeader,
	importJWK,
	jwtVerify,
} from "jose";
import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { generateKeypair, signAgentJWT, signHostJWT } from "../crypto";
import { createMemoryStorage } from "../storage";
import type { FetchFn } from "../types";
import { AgentAuthSDKError } from "../types";

/**
 * @see https://www.rfc-editor.org/rfc/rfc9964
 */
describe("agent keys", () => {
	it("are Ed25519 unless an algorithm is asked for", async () => {
		const { publicKey, privateKey } = await generateKeypair();
		expect(publicKey).toMatchObject({ kty: "OKP", crv: "Ed25519" });
		expect(publicKey.kid).toBe(await calculateJwkThumbprint(publicKey));
		const jwt = await signAgentJWT({
			agentKeypair: { publicKey, privateKey },
			agentId: "agent",
			audience: "https://provider.example.com",
			request: {
				url: "https://provider.example.com/agent/session",
				method: "GET",
			},
		});
		expect(decodeProtectedHeader(jwt).alg).toBe("EdDSA");
	});

	it.each(["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"] as const)(
		"are %s when asked, and sign host and agent JWTs with it",
		async (algorithm) => {
			const keypair = await generateKeypair({ algorithm });
			expect(keypair.publicKey).toMatchObject({ kty: "AKP", alg: algorithm });
			expect(keypair.publicKey.priv).toBeUndefined();
			expect(keypair.privateKey.priv).toBeTypeOf("string");
			const { kid: _kid, ...publicMembers } = keypair.publicKey;
			expect(keypair.publicKey.kid).toBe(
				await calculateJwkThumbprint(publicMembers),
			);

			const verifier = await importJWK(keypair.publicKey, algorithm);
			const agentJWT = await signAgentJWT({
				agentKeypair: keypair,
				agentId: "agent",
				audience: "https://provider.example.com",
				request: {
					url: "https://provider.example.com/agent/session",
					method: "GET",
				},
			});
			const hostJWT = await signHostJWT({
				hostKeypair: keypair,
				audience: "https://provider.example.com",
				request: {
					url: "https://provider.example.com/agent/status",
					method: "GET",
				},
			});
			for (const jwt of [agentJWT, hostJWT]) {
				const { protectedHeader } = await jwtVerify(jwt, verifier, {
					algorithms: [algorithm],
				});
				expect(protectedHeader.alg).toBe(algorithm);
			}
		},
	);

	it("refuse an algorithm the SDK does not know", async () => {
		await expect(
			generateKeypair({ algorithm: "RS256" as "Ed25519" }),
		).rejects.toMatchObject({ code: "unsupported_algorithm" });
	});

	it("are refused for signing when their type names no algorithm, instead of signing as EdDSA", async () => {
		const keypair = await generateKeypair();
		for (const privateKey of [
			{ ...keypair.privateKey, kty: "XYZ" },
			{ ...keypair.privateKey, alg: "ML-DSA-65" },
		]) {
			const error = await signAgentJWT({
				agentKeypair: { publicKey: keypair.publicKey, privateKey },
				agentId: "agent",
				audience: "https://provider.example.com",
				request: {
					url: "https://provider.example.com/agent/session",
					method: "GET",
				},
			}).catch((e: unknown) => e);
			expect(error).toBeInstanceOf(AgentAuthSDKError);
			expect(error).toMatchObject({ code: "unsupported_algorithm" });
		}
	});
});

describe("a client asked for ML-DSA keys", () => {
	it("registers its host and agent with them on a provider that allows ML-DSA", async () => {
		const BASE = "http://localhost:3000";
		const t = await getTestInstance({
			plugins: [
				agentAuth({
					allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"],
					allowDynamicHostRegistration: true,
					modes: ["autonomous"],
				}),
			],
		});
		const fetchFn: FetchFn = async (input, init) => {
			const req =
				input instanceof Request ? input : new Request(String(input), init);
			return req.url.startsWith(BASE)
				? t.auth.handler(req)
				: new Response("not found", { status: 404 });
		};
		const storage = createMemoryStorage();
		const client = createAgentAuthClient({
			storage,
			fetch: fetchFn,
			keyAlgorithm: "ML-DSA-65",
			approvalTimeoutMs: 1_000,
		});

		const { agentId } = await client.connectAgent({
			provider: BASE,
			mode: "autonomous",
		});

		const host = await storage.getHostIdentity();
		expect(host?.keypair.publicKey).toMatchObject({
			kty: "AKP",
			alg: "ML-DSA-65",
		});
		const connection = await storage.getAgentConnection(agentId);
		expect(connection?.agentKeypair.publicKey).toMatchObject({
			kty: "AKP",
			alg: "ML-DSA-65",
		});

		const stored = await (
			await t.auth.$context
		).adapter.findOne<{
			publicKey: string;
		}>({ model: "agent", where: [{ field: "id", value: agentId }] });
		expect(JSON.parse(stored!.publicKey)).toMatchObject({
			kty: "AKP",
			alg: "ML-DSA-65",
		});

		const status = await client.agentStatus(agentId);
		expect(status.agent_id).toBe(agentId);
	});
});
