import { getTestInstance } from "entro-auth/test";
import { exportJWK } from "jose";
import { describe, expect, it } from "vitest";
import type { AgentJWK } from "../types";
import {
	hostKeyProof,
	agentAuth,
	agentAuthClientPlugin,
	BASE,
	createAgentJWT,
	createTestClient,
	generateTestKeypair,
	json,
	signTestJWT,
} from "./helpers";

/**
 * Keys are checked when they arrive, by importing them, so a key that cannot
 * verify anything (or that carries private key material) is never stored; and
 * a stored key that cannot be used fails closed with a refusal, never a 500.
 */

const ALLOWED = ["Ed25519", "P-256", "RSA", "ML-DSA-65"];

async function setup() {
	const t = await getTestInstance(
		{ plugins: [agentAuth({ allowedKeyAlgorithms: ALLOWED })] },
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const { headers, user } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";
	const context = await t.auth.$context;
	const createHost = (publicKey: unknown) =>
		client.authedPost(
			"/host/create",
			{ name: "Host", public_key: publicKey, default_capabilities: [] },
			cookie,
		);
	const hostCount = async () =>
		(await context.adapter.findMany({ model: "agentHost", where: [] })).length;
	return { t, client, cookie, userId: user.id, context, createHost, hostCount };
}

async function rsaKeypair(
	modulusLength: number,
): Promise<{ publicKey: AgentJWK; privateKey: AgentJWK }> {
	const pair = await globalThis.crypto.subtle.generateKey(
		{
			name: "RSASSA-PKCS1-v1_5",
			modulusLength,
			publicExponent: new Uint8Array([1, 0, 1]),
			hash: "SHA-256",
		},
		true,
		["sign", "verify"],
	);
	const { kty, n, e } = await exportJWK(pair.publicKey);
	return {
		publicKey: { kty: kty ?? "RSA", n, e },
		privateKey: { ...(await exportJWK(pair.privateKey)), kty: "RSA" },
	};
}

async function rsaPublicKey(modulusLength: number): Promise<AgentJWK> {
	const pair = await globalThis.crypto.subtle.generateKey(
		{
			name: "RSASSA-PKCS1-v1_5",
			modulusLength,
			publicExponent: new Uint8Array([1, 0, 1]),
			hash: "SHA-256",
		},
		true,
		["sign", "verify"],
	);
	const { kty, n, e } = await exportJWK(pair.publicKey);
	return { kty: kty ?? "RSA", n, e };
}

async function expectRefusedAtIntake(
	ctx: Awaited<ReturnType<typeof setup>>,
	publicKey: unknown,
) {
	const before = await ctx.hostCount();
	const res = await ctx.createHost(publicKey);
	expect(res.status).toBe(400);
	expect((await json<{ error: string }>(res)).error).toBe("invalid_public_key");
	expect(await ctx.hostCount()).toBe(before);
}

describe("keys at intake", () => {
	it("are refused when they carry private key material, for every key type", async () => {
		const ctx = await setup();
		for (const alg of ["Ed25519", "P-256", "ML-DSA-65"] as const) {
			const { privateKey } = await generateTestKeypair(alg);
			await expectRefusedAtIntake(ctx, privateKey);
		}
		const ed = await generateTestKeypair();
		await expectRefusedAtIntake(ctx, { ...ed.publicKey, k: "c2VjcmV0" });
	});

	it("are refused when they cannot be imported", async () => {
		const ctx = await setup();
		const ml = (await generateTestKeypair("ML-DSA-65")).publicKey;
		const ed = (await generateTestKeypair()).publicKey;
		const p1 = (await generateTestKeypair("P-256")).publicKey;
		const p2 = (await generateTestKeypair("P-256")).publicKey;

		for (const key of [
			{ ...ml, pub: String(ml.pub).slice(0, 40) },
			{ ...ed, x: String(ed.x).slice(0, 20) },
			// x of one point with y of another: not on the curve.
			{ ...p1, y: p2.y },
		]) {
			await expectRefusedAtIntake(ctx, key);
		}
	});

	it("are refused for RSA under 2048 bits, and accepted at 2048", async () => {
		const ctx = await setup();
		await expectRefusedAtIntake(ctx, await rsaPublicKey(1024));
		const rsa = await rsaKeypair(2048);
		const ok = await ctx.client.authedPost(
			"/host/create",
			{ name: "RSA host", proof: await hostKeyProof(rsa, ctx.userId) },
			ctx.cookie,
		);
		expect(ok.ok).toBe(true);
	});

	it("are refused for an agent key carried in a host JWT", async () => {
		const ctx = await setup();
		const host = await generateTestKeypair();
		const { hostId } = await json<{ hostId: string }>(
			await ctx.createHost(host.publicKey),
		);
		const ml = (await generateTestKeypair("ML-DSA-65")).publicKey;
		const jwt = await signTestJWT({
			privateKey: host.privateKey,
			subject: hostId,
			issuer: hostId,
			typ: "host+jwt",
			audience: BASE,
			additionalClaims: {
				agent_public_key: { ...ml, pub: String(ml.pub).slice(0, 40) },
			},
		});
		const res = await ctx.client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body: JSON.stringify({ name: "Agent" }),
		});
		expect(res.status).toBe(400);
		expect((await json<{ error: string }>(res)).error).toBe(
			"invalid_public_key",
		);
	});
});

describe("stored keys that cannot be used", () => {
	it("refuse a host's JWT with 401 instead of failing", async () => {
		const ctx = await setup();
		const host = await generateTestKeypair();
		const { hostId } = await json<{ hostId: string }>(
			await ctx.createHost(host.publicKey),
		);
		const ml = (await generateTestKeypair("ML-DSA-65")).publicKey;

		// Rows written by an earlier version, which stored keys unchecked.
		for (const stored of [
			host.privateKey,
			{ ...ml, pub: String(ml.pub).slice(0, 40) },
			{ ...host.publicKey, kty: "XYZ" },
		]) {
			await ctx.context.adapter.update({
				model: "agentHost",
				where: [{ field: "id", value: hostId }],
				update: { publicKey: JSON.stringify(stored) },
			});
			const jwt = await signTestJWT({
				privateKey: host.privateKey,
				subject: hostId,
				issuer: hostId,
				typ: "host+jwt",
				audience: BASE,
				additionalClaims: {
					agent_public_key: (await generateTestKeypair()).publicKey,
				},
			});
			const res = await ctx.client.api("/agent/register", {
				method: "POST",
				headers: { authorization: `Bearer ${jwt}` },
				body: JSON.stringify({ name: "Agent" }),
			});
			expect(res.status).toBe(401);
			expect((await json<{ error: string }>(res)).error).toBe(
				"invalid_public_key",
			);
		}
	});

	it("refuse an agent's JWT with 401 and introspect as inactive", async () => {
		const ctx = await setup();
		const host = await generateTestKeypair();
		const { hostId } = await json<{ hostId: string }>(
			await ctx.createHost(host.publicKey),
		);
		const agent = await generateTestKeypair("ML-DSA-65");
		const { agentId } = await ctx.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: agent,
			hostId,
		});

		for (const stored of [
			{ ...agent.publicKey, pub: String(agent.publicKey.pub).slice(0, 40) },
			agent.privateKey,
			await rsaPublicKey(1024),
		]) {
			await ctx.context.adapter.update({
				model: "agent",
				where: [{ field: "id", value: agentId }],
				update: { publicKey: JSON.stringify(stored) },
			});

			const session = await ctx.client.api("/agent/session", {
				method: "GET",
				headers: {
					authorization: `Bearer ${await createAgentJWT(agent.privateKey, agentId)}`,
				},
			});
			expect(session.status).toBe(401);
			expect((await json<{ error: string }>(session)).error).toBe(
				"invalid_public_key",
			);

			const introspected = await ctx.client.api("/agent/introspect", {
				method: "POST",
				body: JSON.stringify({
					token: await createAgentJWT(agent.privateKey, agentId),
				}),
			});
			expect(introspected.status).toBe(200);
			expect(await json<{ active: boolean }>(introspected)).toEqual({
				active: false,
			});
		}
	});
});
