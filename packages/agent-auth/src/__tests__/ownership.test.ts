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
		const s = await setup();
		const v = await s.unownedHost();
		const res = await s.client.authedPost(
			"/host/create",
			{
				name: "mine",
				public_key: v.host.publicKey,
				jwks_url: "https://elsewhere.example/jwks.json",
			},
			s.attacker.cookie,
		);
		expect(res.status).toBe(409);
		const host = await s.row("agentHost", v.hostId);
		expect(host?.userId ?? null).toBeNull();
		expect(host?.jwksUrl ?? null).toBeNull();
	});

	it("cannot be switched to a signed-in user's account", async () => {
		const s = await setup();
		const v = await s.unownedHost();
		const res = await s.client.authedPost(
			"/host/switch-account",
			{ host_id: v.hostId },
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
		expect((await s.row("agent", v.agentId))?.userId ?? null).toBeNull();
		expect((await s.row("agentHost", v.hostId))?.userId ?? null).toBeNull();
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

describe("organization colleagues", () => {
	async function orgSetup(role: string) {
		const s = await setup();
		const tag = role.replace(/\W/g, "");
		const colleague = await s.signUp(`colleague-${tag}@example.com`);
		const now = new Date();
		const org = await s.context.adapter.create<
			Record<string, unknown>,
			{ id: string }
		>({
			model: "organization",
			data: { name: "Acme", slug: `acme-${tag}`, createdAt: now },
		});
		for (const [userId, memberRole] of [
			[s.victim.id, "owner"],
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
		const host: Keypair = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "Victim host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		return { ...s, colleague, hostId };
	}

	it("who are plain members cannot update, revoke or switch a colleague's host", async () => {
		const s = await orgSetup("member");
		for (const [path, body] of [
			["/host/update", { host_id: s.hostId, name: "renamed" }],
			["/host/revoke", { host_id: s.hostId }],
			["/host/switch-account", { host_id: s.hostId }],
		] as const) {
			const res = await s.client.authedPost(path, body, s.colleague.cookie);
			expect(res.status).toBe(404);
		}
		const host = await s.row("agentHost", s.hostId);
		expect(host?.userId).toBe(s.victim.id);
		expect(host?.status).toBe("active");
	});

	it("who are admins manage a colleague's host but cannot replace its key", async () => {
		const s = await orgSetup("member,admin");
		const rename = await s.client.authedPost(
			"/host/update",
			{ host_id: s.hostId, name: "renamed" },
			s.colleague.cookie,
		);
		expect(rename.ok).toBe(true);

		const before = await s.row("agentHost", s.hostId);
		const rekey = await s.client.authedPost(
			"/host/update",
			{
				host_id: s.hostId,
				public_key: (await generateTestKeypair()).publicKey,
			},
			s.colleague.cookie,
		);
		expect(rekey.status).toBe(403);
		expect((await s.row("agentHost", s.hostId))?.publicKey).toBe(
			before?.publicKey,
		);

		const revoke = await s.client.authedPost(
			"/host/revoke",
			{ host_id: s.hostId },
			s.colleague.cookie,
		);
		expect(revoke.ok).toBe(true);
	});

	it("who are not in the host owner's organization get 404", async () => {
		const s = await orgSetup("admin");
		const res = await s.client.authedPost(
			"/host/update",
			{ host_id: s.hostId, name: "renamed" },
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
	});
});
