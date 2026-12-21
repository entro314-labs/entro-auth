import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	BASE,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
	json,
	signTestJWT,
	rotateHostKeyBody,
} from "./helpers";
import type { BoundRequest } from "./helpers";

/**
 * Hosts and agents as stored rows: a stored key that is not a key fails closed
 * with 401 on every path, hosts are selected only by id or by the thumbprint
 * of their stored key, and host JWTs are used once.
 */

type Keypair = Awaited<ReturnType<typeof generateTestKeypair>>;

async function setup() {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					capabilities: [{ name: "read_data", description: "Read data" }],
					modes: ["delegated", "autonomous"],
					defaultHostCapabilities: ["read_data"],
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const context = await t.auth.$context;
	const hostJWT = (
		host: Keypair,
		iss: string,
		request: BoundRequest,
		claims: Record<string, unknown> = {},
	) =>
		signTestJWT({
			privateKey: host.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: BASE,
			request,
			additionalClaims: claims,
		});

	/** A host that registered itself, with one autonomous agent. */
	const selfRegistered = async () => {
		const host = await generateTestKeypair();
		const agent = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const res = await client.jwtPost(
			"/agent/register",
			{ name: "a", capabilities: ["read_data"], mode: "autonomous" },
			(request) =>
				hostJWT(host, iss, request, {
					host_public_key: host.publicKey,
					agent_public_key: agent.publicKey,
				}),
		);
		const body = await json<{ host_id: string; agent_id: string }>(res);
		expect(res.ok).toBe(true);
		return { host, agent, iss, hostId: body.host_id, agentId: body.agent_id };
	};
	return { t, client, context, hostJWT, selfRegistered };
}

describe("a stored key that is not a key", () => {
	for (const stored of ["null", "5", '"str"', "{not json"]) {
		it(`(${stored}) is refused with 401 on every path`, async () => {
			const s = await setup();
			const v = await s.selfRegistered();
			for (const model of ["agentHost", "agent"]) {
				await s.context.adapter.update({
					model,
					where: [
						{ field: "id", value: model === "agent" ? v.agentId : v.hostId },
					],
					update: { publicKey: stored },
				});
			}
			const host = async (request: BoundRequest) =>
				s.hostJWT(v.host, v.hostId, request, {
					agent_public_key: (await generateTestKeypair()).publicKey,
				});
			const agent = (request?: BoundRequest) =>
				signTestJWT({
					privateKey: v.agent.privateKey,
					subject: v.agentId,
					audience: BASE,
					request,
				});
			const statuses = {
				register: (
					await s.client.jwtPost(
						"/agent/register",
						{ name: "x", mode: "autonomous" },
						host,
					)
				).status,
				claim: (
					await s.client.jwtPost("/agent/claim", { agent_id: v.agentId }, host)
				).status,
				hostRotate: (await s.client.jwtPost("/host/rotate-key", {}, host))
					.status,
				hostMiddleware: (
					await s.client.jwtGet(`/agent/status?agent_id=${v.agentId}`, host)
				).status,
				agentMiddleware: (await s.client.jwtGet("/agent/session", agent))
					.status,
			};
			expect(statuses).toEqual({
				register: 401,
				claim: 401,
				hostRotate: 401,
				hostMiddleware: 401,
				agentMiddleware: 401,
			});
			const introspected = await s.client.api("/agent/introspect", {
				method: "POST",
				body: JSON.stringify({ token: await agent() }),
			});
			expect(introspected.status).toBe(200);
			expect(await json(introspected)).toEqual({ active: false });
		});
	}
});

describe("host lookup", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("does not select a host with no stored key by a kid it was given", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		vi.spyOn(globalThis, "fetch").mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ keys: [{ ...host.publicKey, kid: "legacy-kid" }] }),
					{ status: 200 },
				),
		);
		// A row written by an earlier version: keys only in a JWKS, and a kid
		// the client chose.
		const now = new Date();
		await s.context.adapter.create({
			model: "agentHost",
			data: {
				name: "legacy",
				userId: null,
				publicKey: "",
				kid: "legacy-kid",
				jwksUrl: "https://legacy.example.com/jwks.json",
				defaultCapabilities: [],
				status: "active",
				createdAt: now,
				updatedAt: now,
			},
		});
		const agentPublicKey = (await generateTestKeypair()).publicKey;
		const res = await s.client.jwtPost(
			"/agent/register",
			{ name: "x", mode: "autonomous" },
			(request) =>
				signTestJWT({
					privateKey: host.privateKey,
					subject: "legacy-kid",
					issuer: "legacy-kid",
					typ: "host+jwt",
					audience: BASE,
					kid: "legacy-kid",
					request,
					additionalClaims: { agent_public_key: agentPublicKey },
				}),
		);
		expect(res.status).toBe(401);
	});

	it("on key rotation accepts the thumbprint of the host's key as iss", async () => {
		const s = await setup();
		const { headers } = await s.t.signInWithTestUser();
		const host = await generateTestKeypair();
		const created = await s.client.authedPost(
			"/host/create",
			{ name: "rotating", public_key: host.publicKey },
			headers.get("cookie") ?? "",
		);
		const { hostId } = await json<{ hostId: string }>(created);
		const iss = await computeThumbprint(host.publicKey);
		// The host's id is not its thumbprint; the SDK sends the thumbprint.
		expect(hostId).not.toBe(iss);
		const next = await generateTestKeypair();
		const rotation = await rotateHostKeyBody({ current: host, iss, next });
		const res = await s.client.api("/host/rotate-key", {
			method: "POST",
			headers: { authorization: rotation.authorization },
			body: rotation.body,
		});
		expect(res.ok).toBe(true);
	});
});

describe("a host JWT", () => {
	it("is refused the second time the middleware sees it", async () => {
		const s = await setup();
		const v = await s.selfRegistered();
		const path = `/agent/status?agent_id=${v.agentId}`;
		const jwt = await s.hostJWT(v.host, v.hostId, { path, method: "GET" });
		const call = () =>
			s.client.api(path, {
				method: "GET",
				headers: { authorization: `Bearer ${jwt}` },
			});
		expect((await call()).ok).toBe(true);
		const replay = await call();
		expect(replay.status).toBe(401);
		expect((await json<{ error: string }>(replay)).error).toBe("jti_replay");
	});
});
