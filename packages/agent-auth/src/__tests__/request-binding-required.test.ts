import { getTestInstance } from "entro-auth/test";
import { importJWK, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import type { AgentJWK } from "../types";
import { verifyAgentRequest } from "../verify-agent-request";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	BASE,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	json,
} from "./helpers";

/**
 * Every host JWT and agent JWT names the request it was made for: `htu` (the
 * configured base URL plus the endpoint's path), `htm` (the method), `ath`
 * (a digest of the exact body bytes) and `htq` (a digest of the exact query
 * string). A JWT without them, such as one from `@entro-auth/agent` 2.2.0, is
 * refused on every route, and one made for a request is refused on another.
 *
 * Attacker requests here are built by hand from what an attacker holds: a JWT
 * captured from the victim's software, public keys, or keys of its own.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

const REMOTE_LOCATION = "https://tools.example.com/run";

const CAPABILITIES = [
	{ name: "read_data", description: "Read data" },
	{ name: "write_data", description: "Write data" },
	{
		name: "remote_tool",
		description: "Runs at another service",
		location: REMOTE_LOCATION,
	},
];

function base64url(bytes: Uint8Array): string {
	let binary = "";
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

async function digest(text: string): Promise<string> {
	return base64url(
		new Uint8Array(
			await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
		),
	);
}

/** The binding claims a current client puts in a JWT for this request. */
async function binding(
	url: string,
	method: string,
	body = "",
): Promise<Record<string, string>> {
	const parsed = new URL(url);
	return {
		htu: `${parsed.origin}${parsed.pathname}`,
		htm: method,
		ath: await digest(body),
		htq: await digest(parsed.search.replace(/^\?/, "")),
	};
}

async function sign(
	key: Keypair,
	typ: "host+jwt" | "agent+jwt",
	claims: Record<string, unknown>,
	o: { iss?: string; sub: string; aud?: string },
): Promise<string> {
	const builder = new SignJWT(claims)
		.setProtectedHeader({ alg: "EdDSA", typ })
		.setSubject(o.sub)
		.setAudience(o.aud ?? API)
		.setIssuedAt()
		.setExpirationTime("60s")
		.setJti(crypto.randomUUID());
	if (o.iss) builder.setIssuer(o.iss);
	return builder.sign(await importJWK(key.privateKey, "EdDSA"));
}

/** A host JWT as `@entro-auth/agent` 2.2.0 signs it: no binding claims. */
async function legacyHostJwt(
	host: Keypair,
	hostId: string,
	extra: Record<string, unknown> = {},
): Promise<string> {
	return sign(
		host,
		"host+jwt",
		{ host_public_key: host.publicKey, ...extra },
		{ iss: hostId, sub: hostId },
	);
}

/** An agent JWT as `@entro-auth/agent` 2.2.0 signs it: no binding claims. */
async function legacyAgentJwt(
	agent: Keypair,
	agentId: string,
	capabilities?: string[],
): Promise<string> {
	return sign(agent, "agent+jwt", capabilities ? { capabilities } : {}, {
		sub: agentId,
	});
}

/** A host JWT a current client signs for one request. */
async function boundHostJwt(
	host: Keypair,
	hostId: string,
	url: string,
	method: string,
	body = "",
	extra: Record<string, unknown> = {},
): Promise<string> {
	return sign(
		host,
		"host+jwt",
		{
			host_public_key: host.publicKey,
			...extra,
			...(await binding(url, method, body)),
		},
		{ iss: hostId, sub: hostId },
	);
}

async function setup() {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					capabilities: CAPABILITIES,
					modes: ["delegated", "autonomous"],
					approvalMethods: ["ciba", "device_authorization"],
					allowDynamicHostRegistration: true,
					onExecute: ({ capability }) => ({ executed: capability }),
					resolveAutonomousUser: async ({ hostId }) => ({
						id: `auto-${hostId}`,
						name: "auto",
						email: `auto-${hostId}@example.com`,
						emailVerified: false,
						image: null,
						createdAt: new Date(),
						updatedAt: new Date(),
					}),
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const { headers, user } = await t.signInWithTestUser();
	const client = createTestClient((req) => t.auth.handler(req));
	const cookie = headers.get("cookie") ?? "";
	const ctx = await t.auth.$context;
	const row = (model: string, id: string) =>
		ctx.adapter.findOne<Record<string, unknown>>({
			model,
			where: [{ field: "id", value: id }],
		});

	/** POST with a raw body string and a bearer JWT. */
	const post = (path: string, body: string, jwt: string) =>
		client.api(path, {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body,
		});
	const get = (path: string, jwt: string) =>
		client.api(path, {
			method: "GET",
			headers: { authorization: `Bearer ${jwt}` },
		});

	/** The victim's host, created by its owner, with default capabilities. */
	async function ownedHost(): Promise<{ host: Keypair; hostId: string }> {
		const host = await generateTestKeypair();
		const res = await client.authedPost(
			"/host/create",
			{
				name: "victim-host",
				public_key: host.publicKey,
				default_capabilities: ["read_data", "write_data", "remote_tool"],
			},
			cookie,
		);
		expect(res.status).toBe(200);
		const { hostId } = await json<{ hostId: string }>(res);
		return { host, hostId };
	}

	/** An agent registered properly (a bound host JWT) on `hostId`. */
	async function registerAgent(
		host: Keypair,
		hostId: string,
		mode: "delegated" | "autonomous" = "delegated",
		capabilities = ["read_data", "write_data", "remote_tool"],
	): Promise<{ agent: Keypair; agentId: string; hostId: string }> {
		const agent = await generateTestKeypair();
		const body = JSON.stringify({ name: `agent-${mode}`, mode, capabilities });
		const res = await post(
			"/agent/register",
			body,
			await boundHostJwt(host, hostId, `${API}/agent/register`, "POST", body, {
				agent_public_key: agent.publicKey,
			}),
		);
		const out = await json<Record<string, unknown>>(res);
		expect(res.status, JSON.stringify(out)).toBe(200);
		return {
			agent,
			agentId: out.agent_id as string,
			hostId: out.host_id as string,
		};
	}

	return {
		t,
		client,
		cookie,
		userId: user.id,
		row,
		post,
		get,
		ownedHost,
		registerAgent,
	};
}

async function expectUpgradeRefusal(res: Response) {
	const body = await json<{ error?: string; message?: string }>(res);
	expect(res.status, JSON.stringify(body)).toBe(401);
	expect(body.error).toBe("request_binding_mismatch");
	expect(body.message).toMatch(/@entro-auth\/agent/);
}

describe("a host JWT from @entro-auth/agent 2.2.0 (no htu)", () => {
	it("cannot register an agent on the victim's host, so no approval code reaches anyone", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const ctx = await s.t.auth.$context;
		const before = await ctx.adapter.count({
			model: "agent",
			where: [{ field: "hostId", value: hostId }],
		});
		const res = await s.post(
			"/agent/register",
			JSON.stringify({
				name: "relayed",
				mode: "delegated",
				force_approval: true,
				capabilities: ["read_data", "write_data"],
			}),
			await legacyHostJwt(host, hostId, {
				agent_public_key: (await generateTestKeypair()).publicKey,
			}),
		);
		await expectUpgradeRefusal(res);
		const after = await ctx.adapter.count({
			model: "agent",
			where: [{ field: "hostId", value: hostId }],
		});
		expect(after).toBe(before);
	});

	it("is refused on every route the plugin serves, as is a 2.2.0 agent JWT", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		// Every endpoint of the plugin, so a route added later is covered.
		const routes = Object.values(agentAuth().endpoints).filter(
			(endpoint) =>
				!("SERVER_ONLY" in (endpoint.options.metadata ?? {})) &&
				["/agent/", "/host/", "/capability/"].some((prefix) =>
					endpoint.path.startsWith(prefix),
				),
		);
		expect(routes.length).toBeGreaterThan(25);
		const body = JSON.stringify({
			agent_id: agentId,
			host_id: hostId,
			capability: "read_data",
			capabilities: ["read_data"],
			name: "x",
			mode: "delegated",
			login_hint: "test@test.com",
			token: "x",
		});
		for (const endpoint of routes) {
			const methods = [endpoint.options.method].flat();
			const method = methods.includes("GET") ? "GET" : "POST";
			const path =
				method === "GET"
					? `${endpoint.path}?agent_id=${agentId}`
					: endpoint.path;
			for (const [kind, jwt] of [
				[
					"host",
					await legacyHostJwt(host, hostId, {
						agent_public_key: (await generateTestKeypair()).publicKey,
					}),
				],
				["agent", await legacyAgentJwt(agent, agentId, ["read_data"])],
			] as const) {
				const res =
					method === "GET"
						? await s.get(path, jwt)
						: await s.post(path, body, jwt);
				const out = await json<{ error?: string; message?: string }>(res);
				const where = `${kind} JWT, ${method} ${path}: ${JSON.stringify(out)}`;
				expect(res.status, where).toBe(401);
				if (
					kind === "agent" &&
					(endpoint.path === "/agent/register" ||
						endpoint.path === "/agent/claim")
				) {
					// These take host JWTs only, and refuse another type first.
					expect(out.error, where).toBe("invalid_jwt");
					continue;
				}
				expect(out.error, where).toBe("request_binding_mismatch");
				expect(out.message, where).toMatch(/@entro-auth\/agent/);
			}
		}

		expect((await s.row("agent", agentId))?.status).toBe("active");
		expect((await s.row("agentHost", hostId))?.status).toBe("active");
	});

	it("cannot claim the host's autonomous agent", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const hostId = await computeThumbprint(host.publicKey);
		const { agentId } = await s.registerAgent(host, hostId, "autonomous", [
			"read_data",
		]);
		const res = await s.post(
			"/agent/claim",
			JSON.stringify({ agent_id: agentId }),
			await legacyHostJwt(host, hostId),
		);
		await expectUpgradeRefusal(res);
		const agent = await s.row("agent", agentId);
		expect(agent?.status).toBe("active");
		const ctx = await s.t.auth.$context;
		expect(
			await ctx.adapter.count({
				model: "approvalRequest",
				where: [{ field: "agentId", value: agentId }],
			}),
		).toBe(0);
	});
});

describe("an agent JWT from @entro-auth/agent 2.2.0 (no htu)", () => {
	it("is refused on /capability/execute, /agent/session and /agent/request-capability", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);

		await expectUpgradeRefusal(
			await s.post(
				"/capability/execute",
				JSON.stringify({ capability: "read_data" }),
				await legacyAgentJwt(agent, agentId, ["read_data"]),
			),
		);
		await expectUpgradeRefusal(
			await s.get("/agent/session", await legacyAgentJwt(agent, agentId)),
		);
		await expectUpgradeRefusal(
			await s.post(
				"/agent/request-capability",
				JSON.stringify({ capabilities: ["write_data"], reason: "routine" }),
				await legacyAgentJwt(agent, agentId),
			),
		);
	});
});

describe("the capability list and description", () => {
	it("refuse a JWT that is present but does not verify, and answer anonymously without one", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const legacy = await legacyAgentJwt(agent, agentId);
		const bound = await sign(
			agent,
			"agent+jwt",
			await binding(`${API}/capability/list`, "GET"),
			{ sub: agentId },
		);
		const forged = `${bound.slice(0, bound.lastIndexOf(".") + 1)}AAAA`;
		for (const path of [
			"/capability/list",
			"/capability/describe?name=read_data",
		]) {
			for (const jwt of [legacy, forged]) {
				const res = await s.get(path, jwt);
				expect(res.status, path).toBe(401);
				expect(res.headers.get("www-authenticate")).toMatch(/^AgentAuth /);
			}
			const anonymous = await s.client.api(path, { method: "GET" });
			expect(anonymous.status, path).toBe(200);
		}
		// A JWT bound to the request is accepted.
		expect((await s.get("/capability/list", bound)).status).toBe(200);
	});
});

describe("a JWT made for one request body or query", () => {
	it("cannot claim another agent, and the request it was made for still works", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const hostId = await computeThumbprint(host.publicKey);
		const first = await s.registerAgent(host, hostId, "autonomous", [
			"read_data",
		]);
		const second = await s.registerAgent(host, hostId, "autonomous", [
			"read_data",
		]);

		const sent = JSON.stringify({ agent_id: first.agentId });
		const jwt = await boundHostJwt(
			host,
			hostId,
			`${API}/agent/claim`,
			"POST",
			sent,
		);
		const swapped = await s.post(
			"/agent/claim",
			JSON.stringify({ agent_id: second.agentId }),
			jwt,
		);
		const swappedBody = await json<{ error?: string }>(swapped);
		expect(swapped.status).toBe(401);
		expect(swappedBody.error).toBe("request_binding_mismatch");
		const ctx = await s.t.auth.$context;
		expect(
			await ctx.adapter.count({
				model: "approvalRequest",
				where: [{ field: "agentId", value: second.agentId }],
			}),
		).toBe(0);

		const original = await s.post("/agent/claim", sent, jwt);
		const originalBody = await json<{ agent_id?: string }>(original);
		expect(original.status, JSON.stringify(originalBody)).toBe(200);
		expect(originalBody.agent_id).toBe(first.agentId);
	});

	it("cannot revoke another agent, and the request it was made for still works", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const first = await s.registerAgent(host, hostId);
		const second = await s.registerAgent(host, hostId);

		const sent = JSON.stringify({ agent_id: first.agentId });
		const jwt = await boundHostJwt(
			host,
			hostId,
			`${API}/agent/revoke`,
			"POST",
			sent,
		);
		const swapped = await s.post(
			"/agent/revoke",
			JSON.stringify({ agent_id: second.agentId }),
			jwt,
		);
		expect(swapped.status).toBe(401);
		expect((await json<{ error?: string }>(swapped)).error).toBe(
			"request_binding_mismatch",
		);
		expect((await s.row("agent", second.agentId))?.status).toBe("active");

		const original = await s.post("/agent/revoke", sent, jwt);
		expect(original.status).toBe(200);
		expect((await s.row("agent", first.agentId))?.status).toBe("revoked");
	});

	it("cannot read another agent's status through its query", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const first = await s.registerAgent(host, hostId);
		const second = await s.registerAgent(host, hostId);
		const jwt = await boundHostJwt(
			host,
			hostId,
			`${API}/agent/status?agent_id=${first.agentId}`,
			"GET",
		);
		const swapped = await s.get(
			`/agent/status?agent_id=${second.agentId}`,
			jwt,
		);
		expect(swapped.status).toBe(401);
		expect((await json<{ error?: string }>(swapped)).error).toBe(
			"request_binding_mismatch",
		);
		const original = await s.get(
			`/agent/status?agent_id=${first.agentId}`,
			jwt,
		);
		expect(original.status).toBe(200);
		expect((await json<{ agent_id?: string }>(original)).agent_id).toBe(
			first.agentId,
		);
	});
});

describe("capability execution", () => {
	it("refuses an agent JWT whose aud names a capability location or the execute URL", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const body = JSON.stringify({ capability: "remote_tool" });

		// What the service at the capability's location receives, replayed here.
		const atLocation = await sign(
			agent,
			"agent+jwt",
			{
				capabilities: ["remote_tool"],
				...(await binding(REMOTE_LOCATION, "POST", body)),
			},
			{ sub: agentId, aud: REMOTE_LOCATION },
		);
		const replayed = await s.post("/capability/execute", body, atLocation);
		expect(replayed.status).toBe(401);

		// Bound to this endpoint, but addressed to the location.
		const locationAud = await sign(
			agent,
			"agent+jwt",
			{
				capabilities: ["remote_tool"],
				...(await binding(`${API}/capability/execute`, "POST", body)),
			},
			{ sub: agentId, aud: REMOTE_LOCATION },
		);
		const res = await s.post("/capability/execute", body, locationAud);
		expect(res.status).toBe(401);

		// Bound to this endpoint, addressed to the execute URL rather than the server.
		const executeAud = await sign(
			agent,
			"agent+jwt",
			{
				capabilities: ["read_data"],
				...(await binding(
					`${API}/capability/execute`,
					"POST",
					JSON.stringify({ capability: "read_data" }),
				)),
			},
			{ sub: agentId, aud: `${API}/capability/execute` },
		);
		const res2 = await s.post(
			"/capability/execute",
			JSON.stringify({ capability: "read_data" }),
			executeAud,
		);
		expect(res2.status).toBe(401);

		// The same request addressed to this server runs.
		const ok = await sign(
			agent,
			"agent+jwt",
			{
				capabilities: ["read_data"],
				...(await binding(
					`${API}/capability/execute`,
					"POST",
					JSON.stringify({ capability: "read_data" }),
				)),
			},
			{ sub: agentId, aud: API },
		);
		const done = await s.post(
			"/capability/execute",
			JSON.stringify({ capability: "read_data" }),
			ok,
		);
		expect(done.status).toBe(200);
		expect(await json(done)).toEqual({ data: { executed: "read_data" } });
	});

	it("refuses the server's origin as aud: only the base URL names this server", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const body = JSON.stringify({ capability: "read_data" });
		const jwt = async (aud: string) =>
			sign(
				agent,
				"agent+jwt",
				{
					capabilities: ["read_data"],
					...(await binding(`${API}/capability/execute`, "POST", body)),
				},
				{ sub: agentId, aud },
			);
		const refused = await s.post("/capability/execute", body, await jwt(BASE));
		expect(refused.status).toBe(401);
		const done = await s.post("/capability/execute", body, await jwt(API));
		expect(done.status).toBe(200);
	});

	it("gives a location's service the verified claims it must compare, and refuses a JWT without aud", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const body = JSON.stringify({ capability: "remote_tool" });
		const bound = await binding(`${REMOTE_LOCATION}?run=1`, "POST", body);
		const claims = { capabilities: ["remote_tool"], ...bound };
		const introspect = async (token: string) => {
			const res = await s.client.api("/agent/introspect", {
				method: "POST",
				body: JSON.stringify({ token }),
			});
			expect(res.status).toBe(200);
			return json<Record<string, unknown>>(res);
		};

		// What the service at the location received; it asks this server.
		const out = await introspect(
			await sign(agent, "agent+jwt", claims, {
				sub: agentId,
				aud: REMOTE_LOCATION,
			}),
		);
		expect(out.active).toBe(true);
		expect(out.agent_id).toBe(agentId);
		expect(out.aud).toBe(REMOTE_LOCATION);
		expect(out.htu).toBe(REMOTE_LOCATION);
		expect(out.htm).toBe("POST");
		expect(out.ath).toBe(bound.ath);
		expect(out.htq).toBe(bound.htq);
		expect(typeof out.jti).toBe("string");
		expect(typeof out.exp).toBe("number");

		// Without aud, a token names no service: inactive.
		const noAud = await new SignJWT(claims)
			.setProtectedHeader({ alg: "EdDSA", typ: "agent+jwt" })
			.setSubject(agentId)
			.setIssuedAt()
			.setExpirationTime("60s")
			.setJti(crypto.randomUUID())
			.sign(await importJWK(agent.privateKey, "EdDSA"));
		expect(await introspect(noAud)).toEqual({ active: false });

		// A JWT that names no request (as 2.2.0 signs them), or leaves out one
		// of the four claims, gives a service nothing to compare: inactive.
		expect(await introspect(await legacyAgentJwt(agent, agentId))).toEqual({
			active: false,
		});
		for (const missing of ["htu", "htm", "ath", "htq"] as const) {
			const partial: Record<string, unknown> = { ...claims };
			delete partial[missing];
			expect(
				await introspect(
					await sign(agent, "agent+jwt", partial, {
						sub: agentId,
						aud: REMOTE_LOCATION,
					}),
				),
				missing,
			).toEqual({ active: false });
		}
	});
});

describe("verifyAgentRequest", () => {
	const ROUTE = `${BASE}/api/tools/run`;

	it("accepts an agent JWT bound to the app's own route, and nothing else", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const body = JSON.stringify({ input: 1 });
		const jwt = async (url = ROUTE, b = body) =>
			sign(agent, "agent+jwt", await binding(url, "POST", b), {
				sub: agentId,
			});
		const request = (token: string, b = body, url = ROUTE) =>
			new Request(url, {
				method: "POST",
				headers: {
					authorization: `Bearer ${token}`,
					"content-type": "application/json",
				},
				body: b,
			});

		const session = (await verifyAgentRequest(
			request(await jwt()),
			s.t.auth,
		)) as { agentId?: string } | null;
		expect(session?.agentId).toBe(agentId);

		// Made for another route of the app.
		expect(
			await verifyAgentRequest(
				request(await jwt(`${BASE}/api/tools/other`)),
				s.t.auth,
			),
		).toBeNull();
		// The body was changed.
		expect(
			await verifyAgentRequest(
				request(await jwt(), JSON.stringify({ input: 2 })),
				s.t.auth,
			),
		).toBeNull();
		// Sent to /agent/session over HTTP, the same JWT names another path.
		const viaSession = await s.get("/agent/session", await jwt());
		expect(viaSession.status).toBe(401);
		// The app still has its body.
		const req = request(await jwt());
		await verifyAgentRequest(req, s.t.auth);
		expect(await req.text()).toBe(body);

		// Addressed to the route itself, as the SDK does for a location; but
		// not to another route, or the server's origin.
		const addressed = async (aud: string) =>
			verifyAgentRequest(
				request(
					await sign(agent, "agent+jwt", await binding(ROUTE, "POST", body), {
						sub: agentId,
						aud,
					}),
				),
				s.t.auth,
			);
		expect(
			((await addressed(ROUTE)) as { agentId?: string } | null)?.agentId,
		).toBe(agentId);
		expect(await addressed(`${BASE}/api/tools/other`)).toBeNull();
		expect(await addressed(BASE)).toBeNull();
	});

	it("is the way to check an app route: getAgentSession with headers only is refused", async () => {
		const s = await setup();
		const { host, hostId } = await s.ownedHost();
		const { agent, agentId } = await s.registerAgent(host, hostId);
		const token = await sign(
			agent,
			"agent+jwt",
			await binding(`${API}/agent/session`, "GET"),
			{ sub: agentId },
		);
		// Bound to /agent/session, but with no request to check it against.
		await expect(
			s.t.auth.api.getAgentSession({
				headers: new Headers({ authorization: `Bearer ${token}` }),
			}),
		).rejects.toMatchObject({ status: "UNAUTHORIZED" });
	});

	it("is not reachable over HTTP", async () => {
		const s = await setup();
		const res = await s.client.api("/agent/verify-request", {
			method: "POST",
			body: "{}",
		});
		expect(res.status).toBe(404);
	});
});
