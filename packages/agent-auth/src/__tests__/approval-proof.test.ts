import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { AgentAuthOptions } from "../types";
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
 * An approval, a denial or a claim needs proof that the request reached the
 * user (a device `user_code` or a CIBA request addressed to them) or that the
 * user owns the agent; see authorization.ts.
 */

async function setup(options?: Partial<AgentAuthOptions>) {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					capabilities: [{ name: "read_data", description: "Read data" }],
					modes: ["delegated", "autonomous"],
					defaultHostCapabilities: ["read_data"],
					approvalMethods: ["ciba", "device_authorization"],
					...options,
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const context = await t.auth.$context;
	const victim = await t.signInWithTestUser();
	await t.client.signUp.email({
		email: "mallory@example.com",
		password: "password1234",
		name: "Mallory",
	});
	const attacker = await t.signInWithUser(
		"mallory@example.com",
		"password1234",
	);

	const row = (model: string, id: string) =>
		context.adapter.findOne<Record<string, unknown>>({
			model,
			where: [{ field: "id", value: id }],
		});

	const hostJWT = (
		host: Awaited<ReturnType<typeof generateTestKeypair>>,
		iss: string,
		claims: Record<string, unknown> = {},
	) =>
		signTestJWT({
			privateKey: host.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: BASE,
			additionalClaims: claims,
		});

	/** A host that registered itself, with one agent; no user owns it. */
	const unownedAgent = async (mode: "autonomous" | "delegated") => {
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const res = await client.api("/agent/register", {
			method: "POST",
			headers: {
				authorization: `Bearer ${await hostJWT(host, iss, {
					host_public_key: host.publicKey,
					agent_public_key: (await generateTestKeypair()).publicKey,
				})}`,
			},
			body: JSON.stringify({
				name: "victim",
				capabilities: ["read_data"],
				mode,
			}),
		});
		const body = await json<Record<string, unknown>>(res);
		expect(res.ok).toBe(true);
		return { host, iss, body, agentId: body.agent_id as string };
	};

	return {
		t,
		client,
		context,
		row,
		hostJWT,
		unownedAgent,
		victim: { cookie: victim.headers.get("cookie") ?? "", id: victim.user.id },
		attacker: {
			cookie: attacker.headers.get("cookie") ?? "",
			id: attacker.res.user.id,
		},
	};
}

describe("claiming an autonomous agent", () => {
	it("is refused to a user who names it by id without a claim request", async () => {
		const s = await setup();
		const v = await s.unownedAgent("autonomous");
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ agent_id: v.agentId, action: "approve" },
			s.attacker.cookie,
		);
		expect(res.status).toBe(403);
		const agent = await s.row("agent", v.agentId);
		expect(agent?.status).toBe("active");
		expect(agent?.userId ?? null).toBeNull();
	});

	it("works with the user_code of the claim its own host requested", async () => {
		const s = await setup();
		const v = await s.unownedAgent("autonomous");
		const claimRes = await s.client.api("/agent/claim", {
			method: "POST",
			headers: { authorization: `Bearer ${await s.hostJWT(v.host, v.iss)}` },
			body: JSON.stringify({ agent_id: v.agentId }),
		});
		const claim = await json<{ approval: { user_code: string } }>(claimRes);
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{
				agent_id: v.agentId,
				action: "approve",
				user_code: claim.approval.user_code,
			},
			s.victim.cookie,
		);
		expect((await json<{ claimed?: boolean }>(res)).claimed).toBe(true);
		expect((await s.row("agent", v.agentId))?.userId).toBe(s.victim.id);
	});

	it("passes proof of presence before it takes effect", async () => {
		const s = await setup({
			proofOfPresence: {
				enabled: true,
				rpId: "localhost",
				origin: "http://localhost:3000",
			},
		});
		const v = await s.unownedAgent("autonomous");
		const claimRes = await s.client.api("/agent/claim", {
			method: "POST",
			headers: { authorization: `Bearer ${await s.hostJWT(v.host, v.iss)}` },
			body: JSON.stringify({ agent_id: v.agentId }),
		});
		const claim = await json<{ approval: { user_code: string } }>(claimRes);
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{
				agent_id: v.agentId,
				action: "approve",
				user_code: claim.approval.user_code,
			},
			s.victim.cookie,
		);
		// The user has no passkey, so the gate stops the claim.
		expect((await json<{ error?: string }>(res)).error).toBe(
			"webauthn_not_enrolled",
		);
		const agent = await s.row("agent", v.agentId);
		expect(agent?.status).toBe("active");
		expect(agent?.userId ?? null).toBeNull();
	});
});

describe("an approval_id", () => {
	/** The victim's host, an older agent of theirs, and a new agent waiting for approval. */
	async function victimRequest() {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "victim-host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const register = async (name: string, extra: Record<string, unknown>) => {
			const res = await s.client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await s.hostJWT(host, hostId, {
						agent_public_key: (await generateTestKeypair()).publicKey,
					})}`,
				},
				body: JSON.stringify({
					name,
					capabilities: ["read_data"],
					mode: "delegated",
					...extra,
				}),
			});
			return json<Record<string, unknown>>(res);
		};
		const old = await register("victim-old", {});
		const pending = await register("victim-new", { force_approval: true });
		const ciba = await s.client.api("/agent/ciba/authorize", {
			method: "POST",
			headers: { authorization: `Bearer ${await s.hostJWT(host, hostId)}` },
			body: JSON.stringify({
				login_hint: "test@test.com",
				agent_id: pending.agent_id,
			}),
		});
		const { auth_req_id } = await json<{ auth_req_id: string }>(ciba);
		return {
			...s,
			hostId,
			oldAgentId: old.agent_id as string,
			agentId: pending.agent_id as string,
			deviceCode: (pending.approval as { device_code: string }).device_code,
			userCode: (pending.approval as { user_code: string }).user_code,
			cibaId: auth_req_id,
		};
	}

	it("for a CIBA request addressed to another user is refused", async () => {
		const s = await victimRequest();
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: s.cibaId, action: "approve" },
			s.attacker.cookie,
		);
		expect(res.status).toBe(403);
		expect((await s.row("agent", s.agentId))?.userId ?? null).toBeNull();
		expect((await s.row("agent", s.oldAgentId))?.status).toBe("active");
		expect((await s.row("agentHost", s.hostId))?.userId).toBe(s.victim.id);
	});

	it("for a CIBA request addressed to the user approves it", async () => {
		const s = await victimRequest();
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: s.cibaId, action: "approve" },
			s.victim.cookie,
		);
		expect((await json<{ status: string }>(res)).status).toBe("approved");
	});

	it("for a device request needs its user_code", async () => {
		const s = await victimRequest();
		const without = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: s.deviceCode, action: "approve" },
			s.attacker.cookie,
		);
		expect(without.ok).toBe(false);
		expect((await json<{ error: string }>(without)).error).toBe(
			"invalid_user_code",
		);
		expect((await s.row("agent", s.agentId))?.userId ?? null).toBeNull();
	});

	it("that is no longer pending is refused", async () => {
		const s = await victimRequest();
		const first = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: s.cibaId, action: "deny" },
			s.victim.cookie,
		);
		expect(first.ok).toBe(true);
		const again = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: s.cibaId, action: "approve" },
			s.victim.cookie,
		);
		expect(again.ok).toBe(false);
		expect((await s.row("agent", s.agentId))?.status).not.toBe("active");
	});
});

describe("denying a pending agent", () => {
	it("is refused to a user who has no proof", async () => {
		const s = await setup();
		const v = await s.unownedAgent("delegated");
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ agent_id: v.agentId, action: "deny" },
			s.attacker.cookie,
		);
		expect(res.status).toBe(403);
		const agent = await s.row("agent", v.agentId);
		expect(agent?.status).toBe("pending");
		expect(agent?.userId ?? null).toBeNull();
	});

	it("with the user_code rejects the agent without making the user its owner", async () => {
		const s = await setup();
		const v = await s.unownedAgent("delegated");
		const userCode = (v.body.approval as { user_code: string }).user_code;
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ agent_id: v.agentId, action: "deny", user_code: userCode },
			s.attacker.cookie,
		);
		expect(res.ok).toBe(true);
		const agent = await s.row("agent", v.agentId);
		expect(agent?.status).toBe("rejected");
		expect(agent?.userId ?? null).toBeNull();
	});
});

describe("granting capabilities directly", () => {
	it("is refused for an agent nobody owns", async () => {
		const s = await setup({
			capabilities: [
				{ name: "read_data", description: "Read data" },
				{ name: "admin", description: "Administer" },
			],
		});
		const v = await s.unownedAgent("autonomous");
		const res = await s.client.authedPost(
			"/agent/grant-capability",
			{ agent_id: v.agentId, capabilities: ["admin"] },
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
		const grants = await s.context.adapter.findMany<{ capability: string }>({
			model: "agentCapabilityGrant",
			where: [{ field: "agentId", value: v.agentId }],
		});
		expect(grants.map((g) => g.capability)).not.toContain("admin");
	});

	it("is refused for another user's agent", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "victim-host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
			capabilities: ["read_data"],
		});
		const res = await s.client.authedPost(
			"/agent/grant-capability",
			{ agent_id: agentId, capabilities: ["read_data"] },
			s.attacker.cookie,
		);
		expect(res.status).toBe(404);
	});

	it("passes proof of presence for a capability that needs it", async () => {
		const s = await setup({
			capabilities: [
				{ name: "read_data", description: "Read data" },
				{
					name: "wire_money",
					description: "Wire money",
					approvalStrength: "webauthn",
				},
			],
			proofOfPresence: {
				enabled: true,
				rpId: "localhost",
				origin: "http://localhost:3000",
			},
		});
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "own-host", public_key: host.publicKey },
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
			capabilities: ["read_data"],
		});
		const res = await s.client.authedPost(
			"/agent/grant-capability",
			{ agent_id: agentId, capabilities: ["wire_money"] },
			s.victim.cookie,
		);
		// The user has no passkey, so the gate stops the grant.
		expect((await json<{ error?: string }>(res)).error).toBe(
			"webauthn_not_enrolled",
		);
		const grants = await s.context.adapter.findMany<{
			capability: string;
			status: string;
		}>({
			model: "agentCapabilityGrant",
			where: [{ field: "agentId", value: agentId }],
		});
		expect(
			grants.some(
				(g) => g.capability === "wire_money" && g.status === "active",
			),
		).toBe(false);
	});
});

describe("an approval", () => {
	it("works with the fresh code a re-registration returns after the first expired", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const agentKey = await generateTestKeypair();
		const register = async () => {
			const res = await s.client.api("/agent/register", {
				method: "POST",
				headers: {
					authorization: `Bearer ${await s.hostJWT(host, iss, {
						host_public_key: host.publicKey,
						agent_public_key: agentKey.publicKey,
					})}`,
				},
				body: JSON.stringify({ name: "v", capabilities: ["read_data"] }),
			});
			return json<{
				agent_id: string;
				approval: { device_code: string; user_code: string };
			}>(res);
		};
		const first = await register();
		await s.context.adapter.update({
			model: "approvalRequest",
			where: [{ field: "id", value: first.approval.device_code }],
			update: { expiresAt: new Date(Date.now() - 1000) },
		});
		const second = await register();
		expect(second.agent_id).toBe(first.agent_id);
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{
				agent_id: first.agent_id,
				action: "approve",
				user_code: second.approval.user_code,
			},
			s.victim.cookie,
		);
		expect((await json<{ status?: string }>(res)).status).toBe("approved");
	});

	it("by approval_id acts only on the capabilities its request named", async () => {
		const s = await setup({
			capabilities: [
				{ name: "read_data", description: "Read data" },
				{ name: "export", description: "Export" },
				{ name: "delete", description: "Delete" },
			],
		});
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{
				name: "h",
				public_key: host.publicKey,
				default_capabilities: ["read_data"],
			},
			s.victim.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
			capabilities: ["read_data", "export", "delete"],
		});
		const ciba = await s.client.api("/agent/ciba/authorize", {
			method: "POST",
			headers: { authorization: `Bearer ${await s.hostJWT(host, hostId)}` },
			body: JSON.stringify({
				login_hint: "test@test.com",
				agent_id: agentId,
				capabilities: ["export"],
			}),
		});
		const { auth_req_id } = await json<{ auth_req_id: string }>(ciba);
		const res = await s.client.authedPost(
			"/agent/approve-capability",
			{ approval_id: auth_req_id, action: "approve" },
			s.victim.cookie,
		);
		expect(res.ok).toBe(true);
		const grants = await s.context.adapter.findMany<{
			capability: string;
			status: string;
		}>({
			model: "agentCapabilityGrant",
			where: [{ field: "agentId", value: agentId }],
		});
		const status = (c: string) =>
			grants.find((g) => g.capability === c)?.status;
		expect(status("export")).toBe("active");
		expect(status("delete")).toBe("pending");
	});
});
