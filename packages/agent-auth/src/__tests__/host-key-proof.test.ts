import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { AgentAuthOptions, AgentJWK } from "../types";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
	json,
	rotateHostKeyBody,
	signTestJWT,
} from "./helpers";

/**
 * A host key is registered only with proof that the caller holds it, so a key
 * someone merely learned cannot be registered first to capture that host's
 * later self-registration.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

async function setup(options?: Partial<AgentAuthOptions>) {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					capabilities: [{ name: "read_data", description: "Read data" }],
					modes: ["delegated", "autonomous"],
					defaultHostCapabilities: ["read_data"],
					...options,
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const context = await t.auth.$context;
	const signedIn = await t.signInWithTestUser();
	const user = {
		cookie: signedIn.headers.get("cookie") ?? "",
		id: signedIn.user.id,
	};
	await t.client.signUp.email({
		email: "mallory@example.com",
		password: "password1234",
		name: "Mallory",
	});
	const mallory = await t.signInWithUser("mallory@example.com", "password1234");
	const attacker = {
		cookie: mallory.headers.get("cookie") ?? "",
		id: mallory.res.user.id,
	};

	/** POST without the test client's automatic proof. */
	const post = (path: string, body: unknown, cookie?: string) =>
		client.api(path, {
			method: "POST",
			headers: cookie ? { cookie } : {},
			body: JSON.stringify(body),
		});

	/** The host's own first self-registration, as the SDK sends it. */
	const selfRegister = async (host: Keypair, name: string) => {
		const iss = await computeThumbprint(host.publicKey);
		const agentPublicKey = (await generateTestKeypair()).publicKey;
		return client.jwtPost(
			"/agent/register",
			{ name, capabilities: ["read_data"] },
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
					},
				}),
		);
	};

	const agentNamed = async (name: string) =>
		(
			await context.adapter.findMany<{ userId: string | null; hostId: string }>(
				{
					model: "agent",
					where: [{ field: "name", value: name }],
				},
			)
		)[0];

	return { t, client, context, user, attacker, post, selfRegister, agentNamed };
}

describe("registering a host key", () => {
	it("without proof is refused, so a learned key cannot capture its host", async () => {
		const s = await setup();
		const victim = await generateTestKeypair();
		const squat = await s.post(
			"/host/create",
			{ name: "squat", public_key: victim.publicKey },
			s.attacker.cookie,
		);
		expect(squat.status).toBe(400);
		expect((await json<{ error: string }>(squat)).error).toBe(
			"host_key_proof_required",
		);

		const res = await s.selfRegister(victim, "victim-first-agent");
		expect(res.ok).toBe(true);
		expect(
			(await s.agentNamed("victim-first-agent"))?.userId ?? null,
		).toBeNull();
	});

	it("with a proof bound to the signed-in user is accepted", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const res = await s.post(
			"/host/create",
			{ name: "mine", proof: await hostKeyProof(host, s.user.id) },
			s.user.cookie,
		);
		expect(res.ok).toBe(true);
		const { hostId } = await json<{ hostId: string }>(res);
		const row = await s.context.adapter.findOne<{
			kid: string;
			userId: string;
		}>({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
		});
		expect(row?.kid).toBe(await computeThumbprint(host.publicKey));
		expect(row?.userId).toBe(s.user.id);
	});

	it("is refused with a proof that is wrong in any way", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const other = await generateTestKeypair();
		const proofs = [
			// Made by the key's holder for another user.
			await hostKeyProof(host, s.attacker.id),
			// For another server.
			await hostKeyProof(host, s.user.id, {
				audience: "https://elsewhere.example",
			}),
			// iss is not the key's thumbprint.
			await hostKeyProof(host, s.user.id, { issuer: "someone" }),
			// Lives longer than 60 seconds.
			await hostKeyProof(host, s.user.id, { expiresInSeconds: 3600 }),
			// A host JWT, not a proof.
			await hostKeyProof(host, s.user.id, { typ: "host+jwt" }),
			// Signed by another key than the one it carries.
			await hostKeyProof(
				{ publicKey: host.publicKey, privateKey: other.privateKey },
				s.user.id,
			),
		];
		for (const proof of proofs) {
			const res = await s.post(
				"/host/create",
				{ name: "mine", proof },
				s.user.cookie,
			);
			expect(res.status).toBe(401);
			expect((await json<{ error: string }>(res)).error).toBe(
				"invalid_host_key_proof",
			);
		}
	});

	it("is refused to another user who obtained the holder's proof", async () => {
		// The attacker has a proof the key's holder made for themselves (for
		// example pasted into the wrong page), not the private key.
		const s = await setup();
		const host = await generateTestKeypair();
		const captured = await hostKeyProof(host, s.user.id);
		const res = await s.post(
			"/host/create",
			{ name: "taken", proof: captured },
			s.attacker.cookie,
		);
		expect(res.status).toBe(401);
		expect((await json<{ error: string }>(res)).error).toBe(
			"invalid_host_key_proof",
		);
	});

	it("is refused when the same proof is sent twice", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const proof = await hostKeyProof(host, s.user.id);
		const first = await s.post("/host/create", { proof }, s.user.cookie);
		expect(first.ok).toBe(true);
		const replay = await s.post("/host/create", { proof }, s.user.cookie);
		expect(replay.status).toBe(401);
		expect((await json<{ error: string }>(replay)).error).toBe(
			"invalid_host_key_proof",
		);
	});

	it("cannot use a proof as a host JWT", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const proof = await hostKeyProof(host, s.user.id);
		const res = await s.client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${proof}` },
			body: JSON.stringify({ name: "x" }),
		});
		expect(res.status).toBe(401);
	});

	it("through an enrollment token needs a proof bound to that token", async () => {
		const s = await setup();
		const token = async () => {
			const created = await s.post(
				"/host/create",
				{ name: "to enroll", default_capabilities: [] },
				s.user.cookie,
			);
			return (await json<{ enrollmentToken: string }>(created)).enrollmentToken;
		};
		const host = await generateTestKeypair();
		const first = await token();
		const second = await token();

		const bare = await s.post("/host/enroll", {
			token: first,
			public_key: host.publicKey,
		});
		expect(bare.status).toBe(400);

		const wrongToken = await s.post("/host/enroll", {
			token: first,
			proof: await hostKeyProof(host, second, { htu: `${API}/host/enroll` }),
		});
		expect(wrongToken.status).toBe(401);

		const ok = await s.post("/host/enroll", {
			token: first,
			proof: await hostKeyProof(host, first, { htu: `${API}/host/enroll` }),
		});
		expect(ok.ok).toBe(true);
	});

	it("on update needs a proof and a key no other host holds", async () => {
		const s = await setup();
		const created = await s.post(
			"/host/create",
			{
				name: "mine",
				proof: await hostKeyProof(await generateTestKeypair(), s.user.id),
			},
			s.user.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);

		const next = await generateTestKeypair();
		const bare = await s.post(
			"/host/update",
			{ host_id: hostId, public_key: next.publicKey },
			s.user.cookie,
		);
		expect(bare.status).toBe(400);

		const taken = await generateTestKeypair();
		expect((await s.selfRegister(taken, "taken")).ok).toBe(true);
		const conflict = await s.post(
			"/host/update",
			{
				host_id: hostId,
				proof: await hostKeyProof(taken, s.user.id, {
					htu: `${API}/host/update`,
				}),
			},
			s.user.cookie,
		);
		expect(conflict.status).toBe(409);

		const ok = await s.post(
			"/host/update",
			{
				host_id: hostId,
				proof: await hostKeyProof(next, s.user.id, {
					htu: `${API}/host/update`,
				}),
			},
			s.user.cookie,
		);
		expect(ok.ok).toBe(true);
	});

	it("on rotation needs a proof of the new key and a key no other host holds", async () => {
		const s = await setup();
		const current = await generateTestKeypair();
		const created = await s.post(
			"/host/create",
			{ name: "mine", proof: await hostKeyProof(current, s.user.id) },
			s.user.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const rotate = (request: { authorization: string; body: string }) =>
			s.client.api("/host/rotate-key", {
				method: "POST",
				headers: { authorization: request.authorization },
				body: request.body,
			});

		const next = await generateTestKeypair();
		const bare = await rotateHostKeyBody({
			current,
			iss: hostId,
			next,
			body: () => ({ public_key: next.publicKey }),
		});
		expect((await rotate(bare)).status).toBe(400);

		const taken = await generateTestKeypair();
		expect((await s.selfRegister(taken, "taken")).ok).toBe(true);
		expect(
			(
				await rotate(
					await rotateHostKeyBody({ current, iss: hostId, next: taken }),
				)
			).status,
		).toBe(409);

		const ok = await rotate(
			await rotateHostKeyBody({ current, iss: hostId, next }),
		);
		expect(ok.ok).toBe(true);
		// The host keeps its id.
		expect((await json<{ host_id: string }>(ok)).host_id).toBe(hostId);
	});
});

describe("a bare key, as clients before the proof send it", () => {
	it("is refused on create and enroll with the error that says to upgrade, for a key no host holds", async () => {
		const s = await setup();
		const fresh = await generateTestKeypair();
		const created = await s.post(
			"/host/create",
			{ name: "old client", public_key: fresh.publicKey },
			s.user.cookie,
		);
		const pending = await s.post(
			"/host/create",
			{ name: "enroll me", default_capabilities: [] },
			s.user.cookie,
		);
		const { enrollmentToken } = await json<{ enrollmentToken: string }>(
			pending,
		);
		const enrolled = await s.post("/host/enroll", {
			token: enrollmentToken,
			public_key: fresh.publicKey,
		});
		for (const res of [created, enrolled]) {
			expect(res.status).toBe(400);
			const body = await json<{ error: string; message: string }>(res);
			expect(body.error).toBe("host_key_proof_required");
			expect(body.message).toContain("Upgrade @entro-auth/agent");
		}
		expect(
			await s.context.adapter.findMany({
				model: "agentHost",
				where: [
					{ field: "kid", value: await computeThumbprint(fresh.publicKey) },
				],
			}),
		).toHaveLength(0);
	});
});

describe("one host per key", () => {
	it("holds when the same new host registers itself several times at once", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const results = await Promise.all(
			["r1", "r2", "r3"].map((name) => s.selfRegister(host, name)),
		);
		expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
		const rows = await s.context.adapter.findMany({
			model: "agentHost",
			where: [{ field: "kid", value: await computeThumbprint(host.publicKey) }],
		});
		expect(rows).toHaveLength(1);
	});

	it("is enforced by the database", async () => {
		const s = await setup();
		const now = new Date();
		const row = (name: string) => ({
			name,
			userId: null,
			publicKey: "",
			kid: "same-thumbprint",
			jwksUrl: null,
			defaultCapabilities: [],
			status: "active",
			createdAt: now,
			updatedAt: now,
		});
		await s.context.adapter.create({ model: "agentHost", data: row("first") });
		await expect(
			s.context.adapter.create({ model: "agentHost", data: row("second") }),
		).rejects.toThrow();
	});
});
