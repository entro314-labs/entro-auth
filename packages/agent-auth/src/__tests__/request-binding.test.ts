import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { BoundRequest } from "./helpers";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	BASE,
	createTestClient,
	computeThumbprint,
	generateTestKeypair,
	hostKeyProof,
	rotateHostKeyBody,
	json,
	signTestJWT,
} from "./helpers";

/**
 * Agent JWTs, host JWTs and host key proofs are bound to this server's
 * configured base URL, not to whatever host a request names.
 */

async function setup() {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					modes: ["delegated", "autonomous"],
					allowDynamicHostRegistration: true,
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const { headers, user } = await t.signInWithTestUser();
	return {
		t,
		client: createTestClient((req) => t.auth.handler(req)),
		cookie: headers.get("cookie") ?? "",
		userId: user.id,
	};
}

describe("the audience of a JWT", () => {
	it("is not taken from the request's Host header", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const attackerOrigin = "http://attacker.example";
		const res = await s.t.auth.handler(
			new Request(`${API}/host/create`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					cookie: s.cookie,
					host: "attacker.example",
				},
				body: JSON.stringify({
					name: "x",
					proof: await hostKeyProof(host, s.userId, {
						audience: attackerOrigin,
					}),
				}),
			}),
		);
		expect(res.status).toBe(401);

		const created = await s.client.authedPost(
			"/host/create",
			{ name: "mine", public_key: host.publicKey },
			s.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		// Bound to the request it is sent with, so its audience is its only fault.
		const status = await s.t.auth.handler(
			new Request(`${API}/agent/status?agent_id=x`, {
				method: "GET",
				headers: {
					host: "attacker.example",
					authorization: `Bearer ${await signTestJWT({
						privateKey: host.privateKey,
						subject: hostId,
						issuer: hostId,
						typ: "host+jwt",
						audience: attackerOrigin,
						request: { path: "/agent/status?agent_id=x", method: "GET" },
					})}`,
				},
			}),
		);
		expect(status.status).toBe(401);
		expect((await json<{ error: string }>(status)).error).toBe("invalid_jwt");
		expect(BASE).not.toBe(attackerOrigin);
	});
});

describe("a host JWT made for one request", () => {
	/** The victim's host, created with a proper proof, with one active agent. */
	async function victim() {
		const s = await setup();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "victim", public_key: host.publicKey, default_capabilities: [] },
			s.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId,
		});
		const row = async () =>
			(await s.t.auth.$context).adapter.findOne<{
				publicKey: string;
				kid: string;
			}>({
				model: "agentHost",
				where: [{ field: "id", value: hostId }],
			});
		return { ...s, host, hostId, agentId, row };
	}

	/** A host JWT the victim's SDK signed for some request, as a provider sees it. */
	const harvested = (
		host: Awaited<ReturnType<typeof generateTestKeypair>>,
		hostId: string,
		claims: Record<string, unknown>,
		request?: BoundRequest,
	) =>
		signTestJWT({
			privateKey: host.privateKey,
			subject: hostId,
			issuer: hostId,
			typ: "host+jwt",
			audience: API,
			request,
			additionalClaims: claims,
		});

	it("cannot rotate the host's key to an attacker's key", async () => {
		const v = await victim();
		const before = await v.row();
		const attacker = await generateTestKeypair();
		// Made for listing capabilities elsewhere, or with no binding (2.2.0).
		const oldThumbprint = await computeThumbprint(v.host.publicKey);
		for (const claims of [
			{ htu: "https://evil.example/capability/list", htm: "GET" },
			{},
		]) {
			// The attacker binds its proof to whatever a rotation is bound to:
			// the old key's thumbprint, or the harvested JWT's jti.
			for (const bind of ["thumbprint", "jti"] as const) {
				const jwt = await harvested(v.host, v.hostId, claims);
				const jti = JSON.parse(
					atob(jwt.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")),
				).jti;
				const res = await v.client.api("/host/rotate-key", {
					method: "POST",
					headers: { authorization: `Bearer ${jwt}` },
					body: JSON.stringify({
						proof: await hostKeyProof(
							attacker,
							bind === "jti" ? jti : oldThumbprint,
							{ htu: `${API}/host/rotate-key` },
						),
					}),
				});
				expect(res.status).toBe(401);
			}
		}
		expect((await v.row())?.publicKey).toBe(before?.publicKey);
	});

	it("for a rotation to one key cannot install another", async () => {
		const v = await victim();
		const before = await v.row();
		const intended = await generateTestKeypair();
		const attacker = await generateTestKeypair();
		// The victim's rotation to `intended`: a host JWT bound to its body.
		const rotation = await rotateHostKeyBody({
			current: v.host,
			iss: v.hostId,
			next: intended,
		});
		const jti = JSON.parse(
			atob(
				rotation.authorization
					.split(".")[1]!
					.replace(/-/g, "+")
					.replace(/_/g, "/"),
			),
		).jti;
		// The attacker sends that JWT with its own proof, bound to the JWT's jti.
		const res = await v.client.api("/host/rotate-key", {
			method: "POST",
			headers: { authorization: rotation.authorization },
			body: JSON.stringify({
				proof: await hostKeyProof(attacker, jti, {
					htu: `${API}/host/rotate-key`,
				}),
			}),
		});
		expect(res.status).toBe(401);
		expect((await json<{ error: string }>(res)).error).toBe(
			"request_binding_mismatch",
		);
		expect((await v.row())?.publicKey).toBe(before?.publicKey);

		// The same for an agent's key.
		const agentJwt = await harvested(
			v.host,
			v.hostId,
			{ new_key_thumbprint: await computeThumbprint(intended.publicKey) },
			{
				path: "/agent/rotate-key",
				body: JSON.stringify({
					agent_id: v.agentId,
					public_key: intended.publicKey,
				}),
			},
		);
		const agentRes = await v.client.api("/agent/rotate-key", {
			method: "POST",
			headers: { authorization: `Bearer ${agentJwt}` },
			body: JSON.stringify({
				agent_id: v.agentId,
				public_key: attacker.publicKey,
			}),
		});
		expect(agentRes.status).toBe(401);
		expect((await json<{ error: string }>(agentRes)).error).toBe(
			"request_binding_mismatch",
		);
	});

	it("used to register cannot be replayed on another route", async () => {
		const v = await victim();
		const body = JSON.stringify({ name: "second" });
		const jwt = await harvested(
			v.host,
			v.hostId,
			{ agent_public_key: (await generateTestKeypair()).publicKey },
			{ path: "/agent/register", body },
		);
		const registered = await v.client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body,
		});
		expect(registered.ok).toBe(true);
		const replay = await v.client.api(`/agent/status?agent_id=${v.agentId}`, {
			method: "GET",
			headers: { authorization: `Bearer ${jwt}` },
		});
		expect(replay.status).toBe(401);
		expect((await json<{ error: string }>(replay)).error).toBe(
			"request_binding_mismatch",
		);
	});

	it("of a first self-registration cannot be replayed on another route once its host exists", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const body = JSON.stringify({ name: "self", mode: "autonomous" });
		const jwt = await signTestJWT({
			privateKey: host.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: API,
			request: { path: "/agent/register", body },
			additionalClaims: {
				host_public_key: host.publicKey,
				agent_public_key: (await generateTestKeypair()).publicKey,
			},
		});
		const registered = await s.client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body,
		});
		const out = await json<{ agent_id: string; host_id: string }>(registered);
		expect(registered.status, JSON.stringify(out)).toBe(200);

		// The host now exists; the captured JWT names it by thumbprint.
		for (const [path, method, sent] of [
			[`/agent/status?agent_id=${out.agent_id}`, "GET", undefined],
			[
				"/agent/device/code",
				"POST",
				JSON.stringify({ agent_id: out.agent_id }),
			],
			["/agent/revoke", "POST", JSON.stringify({ agent_id: out.agent_id })],
		] as const) {
			const replay = await s.client.api(path, {
				method,
				headers: { authorization: `Bearer ${jwt}` },
				body: sent,
			});
			expect(replay.status, path).toBe(401);
			expect((await json<{ error: string }>(replay)).error).toBe(
				"request_binding_mismatch",
			);
		}
		const context = await s.t.auth.$context;
		const agent = await context.adapter.findOne<{ status: string }>({
			model: "agent",
			where: [{ field: "id", value: out.agent_id }],
		});
		expect(agent?.status).toBe("active");
	});
});

describe("rotating a host key", () => {
	it("keeps the host and its agents, and the old key stops working", async () => {
		const s = await setup();
		const current = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{
				name: "rotating",
				public_key: current.publicKey,
				default_capabilities: [],
			},
			s.cookie,
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const agentKeypair = await generateTestKeypair();
		const { agentId } = await s.client.registerAgentViaHost({
			hostKeypair: current,
			agentKeypair,
			hostId,
		});
		const status = (key: typeof current, iss: string) =>
			s.client.jwtGet(`/agent/status?agent_id=${agentId}`, (request) =>
				signTestJWT({
					privateKey: key.privateKey,
					subject: iss,
					issuer: iss,
					typ: "host+jwt",
					audience: API,
					request,
				}),
			);
		// Signed with the current key before the rotation, sent after it.
		const path = `/agent/status?agent_id=${agentId}`;
		const preRotation = await signTestJWT({
			privateKey: current.privateKey,
			subject: hostId,
			issuer: hostId,
			typ: "host+jwt",
			audience: API,
			request: { path, method: "GET" },
		});
		expect((await status(current, hostId)).ok).toBe(true);

		const next = await generateTestKeypair();
		const rotation = await rotateHostKeyBody({ current, iss: hostId, next });
		const res = await s.client.api("/host/rotate-key", {
			method: "POST",
			headers: { authorization: rotation.authorization },
			body: rotation.body,
		});
		expect(res.status).toBe(200);
		expect((await json<{ host_id: string }>(res)).host_id).toBe(hostId);

		const context = await s.t.auth.$context;
		const agent = await context.adapter.findOne<{ hostId: string }>({
			model: "agent",
			where: [{ field: "id", value: agentId }],
		});
		expect(agent?.hostId).toBe(hostId);

		// The host answers to its new key, by id or by thumbprint.
		expect(
			(await status(next, await computeThumbprint(next.publicKey))).ok,
		).toBe(true);
		expect((await status(next, hostId)).ok).toBe(true);
		// The old key is refused, by id or by its thumbprint, and so is a JWT
		// it signed before the rotation.
		expect((await status(current, hostId)).status).toBe(401);
		expect(
			(await status(current, await computeThumbprint(current.publicKey)))
				.status,
		).toBe(401);
		const replayed = await s.client.api(path, {
			method: "GET",
			headers: { authorization: `Bearer ${preRotation}` },
		});
		expect(replayed.status).toBe(401);

		// The agent's own key still authenticates it.
		const session = await s.client.jwtGet("/agent/session", (request) =>
			signTestJWT({
				privateKey: agentKeypair.privateKey,
				subject: agentId,
				audience: API,
				request,
			}),
		);
		expect(session.status).toBe(200);
		expect((await json<{ agent: { id: string } }>(session)).agent.id).toBe(
			agentId,
		);
	});
});

describe("a host key proof", () => {
	it("made for one endpoint is refused on another", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const res = await s.client.api("/host/create", {
			method: "POST",
			headers: { cookie: s.cookie },
			body: JSON.stringify({
				name: "x",
				proof: await hostKeyProof(host, s.userId, {
					htu: `${API}/host/enroll`,
				}),
			}),
		});
		expect(res.status).toBe(401);
	});
});
