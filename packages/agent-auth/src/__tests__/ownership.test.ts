import { organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { AgentAuthOptions, AgentJWK } from "../types";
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
 * Who may act on a host or an agent named by id: a host or agent that no user
 * owns yet is nobody's to manage, and organization colleagues manage each
 * other's hosts only as owners or admins of a shared organization.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

async function setup(options?: Partial<AgentAuthOptions>) {
	const t = await getTestInstance(
		{
			plugins: [
				organization(),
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
	const victim = await t.signInWithTestUser();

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

	const row = (model: string, id: string) =>
		context.adapter.findOne<Record<string, unknown>>({
			model,
			where: [{ field: "id", value: id }],
		});

	/** A host that registered itself, with one agent; no user owns it. */
	const unownedHost = async (
		mode: "autonomous" | "delegated" = "autonomous",
	) => {
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const jwt = await signTestJWT({
			privateKey: host.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: BASE,
			additionalClaims: {
				host_public_key: host.publicKey,
				agent_public_key: (await generateTestKeypair()).publicKey,
			},
		});
		const res = await client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body: JSON.stringify({
				name: "victim",
				capabilities: ["read_data"],
				mode,
			}),
		});
		const body = await json<Record<string, unknown>>(res);
		expect(res.ok).toBe(true);
		return {
			host,
			hostId: body.host_id as string,
			agentId: body.agent_id as string,
		};
	};

	return {
		t,
		client,
		context,
		victim: {
			cookie: victim.headers.get("cookie") ?? "",
			id: victim.user.id,
		},
		attacker,
		signUp,
		row,
		unownedHost,
	};
}

describe("a host no user owns", () => {
	it("cannot have its key replaced by a signed-in user", async () => {
		const s = await setup();
		const v = await s.unownedHost();
		const before = await s.row("agentHost", v.hostId);
		const res = await s.client.authedPost(
			"/host/update",
			{
				host_id: v.hostId,
				public_key: (await generateTestKeypair()).publicKey,
			},
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
		expect((await s.row("agentHost", v.hostId))?.publicKey).toBe(
			before?.publicKey,
		);
	});

	it("is not linked to whoever posts its public key to /host/create", async () => {
		// An attacker has the host's public key, not its private key: a bare key
		// is all they can send.
		for (const requireHostKeyProof of [true, false]) {
			const s = await setup({ requireHostKeyProof });
			const v = await s.unownedHost();
			const res = await s.client.api("/host/create", {
				method: "POST",
				headers: { cookie: s.attacker.cookie },
				body: JSON.stringify({
					name: "mine",
					public_key: v.host.publicKey,
					jwks_url: "https://elsewhere.example/jwks.json",
				}),
			});
			// A JWKS URL needs a proof that it serves a key the caller holds,
			// so even with requireHostKeyProof off this is refused.
			expect(res.status).toBe(400);
			const host = await s.row("agentHost", v.hostId);
			expect(host?.userId ?? null).toBeNull();
			expect(host?.jwksUrl ?? null).toBeNull();
		}
	});

	it("cannot be revoked by a signed-in user, but can revoke itself", async () => {
		const s = await setup();
		const v = await s.unownedHost();
		const byUser = await s.client.authedPost(
			"/host/revoke",
			{ host_id: v.hostId },
			s.attacker.cookie,
		);
		expect(byUser.status).toBe(404);
		expect((await s.row("agentHost", v.hostId))?.status).not.toBe("revoked");

		const self = await s.client.api("/host/revoke", {
			method: "POST",
			headers: {
				authorization: `Bearer ${await signTestJWT({
					privateKey: v.host.privateKey,
					subject: v.hostId,
					issuer: v.hostId,
					typ: "host+jwt",
					audience: BASE,
				})}`,
			},
			body: JSON.stringify({}),
		});
		expect(self.ok).toBe(true);
		expect((await s.row("agentHost", v.hostId))?.status).toBe("revoked");
	});

	it("is not linked through an enrollment token whose submitted key it holds", async () => {
		// Without proof (compatibility mode) the attacker can send the bare key;
		// the key is still refused because another host holds it.
		const s = await setup({ requireHostKeyProof: false });
		const v = await s.unownedHost();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "enroll me", default_capabilities: [] },
			s.attacker.cookie,
		);
		const { enrollmentToken } = await json<{ enrollmentToken: string }>(
			created,
		);
		const res = await s.client.api("/host/enroll", {
			method: "POST",
			body: JSON.stringify({
				token: enrollmentToken,
				public_key: v.host.publicKey,
			}),
		});
		expect(res.status).toBe(409);
		expect((await s.row("agent", v.agentId))?.userId ?? null).toBeNull();
		expect((await s.row("agentHost", v.hostId))?.userId ?? null).toBeNull();
	});
});

/**
 * Hosts are not scoped to an organization: membership, whatever the role,
 * gives no rights over another member's host.
 */
describe("organization colleagues", () => {
	for (const role of ["member", "admin", "owner"]) {
		it(`as ${role} cannot manage or take over a colleague's host`, async () => {
			const s = await setup();
			const colleague = await s.signUp(`colleague-${role}@example.com`);
			const now = new Date();
			const org = await s.context.adapter.create<
				Record<string, unknown>,
				{ id: string }
			>({
				model: "organization",
				data: { name: "Acme", slug: `acme-${role}`, createdAt: now },
			});
			for (const [userId, memberRole] of [
				[s.victim.id, "member"],
				[colleague.id, role],
			] as const) {
				await s.context.adapter.create({
					model: "member",
					data: {
						organizationId: org.id,
						userId,
						role: memberRole,
						createdAt: now,
					},
				});
			}
			const host = await generateTestKeypair();
			const created = await s.client.authedPost(
				"/host/create",
				{ name: "Victim host", public_key: host.publicKey },
				s.victim.cookie,
			);
			const { hostId } = await json<{ hostId: string }>(created);

			for (const [path, body] of [
				["/host/update", { host_id: hostId, name: "renamed" }],
				["/host/revoke", { host_id: hostId }],
				["/host/switch-account", { host_id: hostId }],
				["/host/get", undefined],
			] as const) {
				const res =
					body === undefined
						? await s.client.authedGet(
								`${path}?host_id=${hostId}`,
								colleague.cookie,
							)
						: await s.client.authedPost(path, body, colleague.cookie);
				expect(res.status).toBe(404);
			}
			const row = await s.row("agentHost", hostId);
			expect(row?.userId).toBe(s.victim.id);
			expect(row?.status).toBe("active");
			expect(row?.name).toBe("Victim host");
		});
	}
});

describe("an agent named by id", () => {
	it("that belongs to another user answers like one that does not exist", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "victim host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
		});
		// Revoked, so a route that reported the status before checking access
		// would answer agent_revoked.
		await s.context.adapter.update({
			model: "agent",
			where: [{ field: "id", value: agentId }],
			update: { status: "revoked" },
		});
		for (const [path, body] of [
			["/agent/revoke", { agent_id: agentId }],
			[
				"/agent/revoke-capability",
				{ agent_id: agentId, capabilities: ["read_data"] },
			],
			["/agent/revoke", { agent_id: "does-not-exist" }],
		] as const) {
			const res = await s.client.authedPost(path, body, s.attacker.cookie);
			expect(res.status).toBe(404);
			expect((await json<{ error: string }>(res)).error).toBe(
				"agent_not_found",
			);
		}
		const read = await s.client.authedGet(
			`/agent/get?agent_id=${agentId}`,
			s.attacker.cookie,
		);
		expect(read.status).toBe(404);
	});

	it("without a user is its host owner's to read and update", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "own host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
		});
		await s.context.adapter.update({
			model: "agent",
			where: [{ field: "id", value: agentId }],
			update: { userId: null },
		});
		const read = await s.client.authedGet(
			`/agent/get?agent_id=${agentId}`,
			s.victim.cookie,
		);
		expect(read.status).toBe(200);
		const listed = await s.client.authedGet("/agent/list", s.victim.cookie);
		expect(
			(await json<{ agents: Array<{ agent_id: string }> }>(listed)).agents.map(
				(a) => a.agent_id,
			),
		).toContain(agentId);
	});

	it("whose user is someone else is not its host owner's to revoke", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "shared host", public_key: host.publicKey },
			s.attacker.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
		});
		// The agent belongs to the victim although it runs on the attacker's host.
		await s.context.adapter.update({
			model: "agent",
			where: [{ field: "id", value: agentId }],
			update: { userId: s.victim.id },
		});
		const res = await s.client.authedPost(
			"/agent/revoke",
			{ agent_id: agentId },
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
		expect((await s.row("agent", agentId))?.status).not.toBe("revoked");
	});
});
