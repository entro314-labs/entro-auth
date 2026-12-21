import { DatabaseSync } from "node:sqlite";
import type { SecondaryStorage } from "@entro-auth/core/db";
import { getMigrations } from "entro-auth/db/migration";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { AgentJWK } from "../types";
import {
	agentAuth,
	agentAuthClientPlugin,
	computeThumbprint,
	createHostJWT,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
	json,
	rotateHostKeyBody,
	signTestJWT,
	API,
} from "./helpers";

/**
 * A host JWT's `jti` is recorded under the thumbprint of the key that
 * verified it, whichever path the request takes, and on the routes that
 * create or change hosts and agents (register, claim, the rotations, enroll,
 * the key-proof routes, revoke and device code) it is recorded in storage
 * every instance shares: secondary storage when verification is kept there,
 * otherwise the database's verification table.
 *
 * `/agent/ciba/authorize` and `/agent/request-capability` use the shared
 * storage too, and `/capability/execute` and `/capability/batch-execute` use
 * secondary storage when the deployment has one.
 *
 * A replay here is the JWT the host sent, captured and sent again unchanged,
 * to another instance, after the first request or at the same time.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

/** Capabilities run by `onExecute`, on any instance. */
const executed: string[] = [];

function pluginOptions() {
	return agentAuth({
		capabilities: [
			{ name: "read_data", description: "Read data" },
			{ name: "write_data", description: "Write data" },
		],
		modes: ["delegated", "autonomous"],
		approvalMethods: ["device_authorization", "ciba"],
		allowDynamicHostRegistration: true,
		onExecute: ({ capability }) => {
			executed.push(capability);
			return { executed: capability };
		},
		resolveAutonomousUser: async ({ hostId }) => ({
			id: `auto-${hostId}`,
			name: "auto",
			email: `auto-${hostId}@example.com`,
			emailVerified: false,
			image: null,
			createdAt: new Date(),
			updatedAt: new Date(),
		}),
	});
}

/** Two auth instances on one database, as two servers behind a balancer. */
async function twoInstances(secondaryStorage?: SecondaryStorage) {
	const database = new DatabaseSync(":memory:");
	// getTestInstance migrates only the database it creates.
	const { runMigrations } = await getMigrations({
		database,
		plugins: [pluginOptions()],
	});
	await runMigrations();
	const make = async (disableTestUser: boolean) => {
		const t = await getTestInstance(
			{
				database,
				...(secondaryStorage ? { secondaryStorage } : {}),
				plugins: [pluginOptions()],
			},
			{
				disableTestUser,
				clientOptions: { plugins: [agentAuthClientPlugin()] },
			},
		);
		return { t, client: createTestClient((req) => t.auth.handler(req)) };
	};
	const first = await make(false);
	const second = await make(true);
	return { first, second };
}

/** A secondary storage held in one map, shared by both instances. */
function sharedMapStorage(): SecondaryStorage {
	const values = new Map<string, { value: string; expiresAt: number | null }>();
	const read = (key: string) => {
		const entry = values.get(key);
		if (!entry) return null;
		if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
			values.delete(key);
			return null;
		}
		return entry.value;
	};
	return {
		get: async (key) => read(key),
		set: async (key, value, ttl) => {
			values.set(key, {
				value,
				expiresAt: ttl ? Date.now() + ttl * 1000 : null,
			});
		},
		delete: async (key) => {
			values.delete(key);
		},
		getAndDelete: async (key) => {
			const value = read(key);
			values.delete(key);
			return value;
		},
		increment: async (key, ttl) => {
			const next = Number(read(key) ?? 0) + 1;
			const entry = values.get(key);
			values.set(key, {
				value: String(next),
				expiresAt: entry?.expiresAt ?? (ttl ? Date.now() + ttl * 1000 : null),
			});
			return next;
		},
	};
}

type Client = ReturnType<typeof createTestClient>;

function post(client: Client, path: string, body: string, jwt: string) {
	return client.api(path, {
		method: "POST",
		headers: { authorization: `Bearer ${jwt}` },
		body,
	});
}

/** A self-registration as a host the server does not know sends it. */
async function selfRegistration(host: Keypair) {
	const agent = await generateTestKeypair();
	const body = JSON.stringify({
		name: "self-registered",
		mode: "autonomous",
		capabilities: ["read_data"],
	});
	const thumbprint = await computeThumbprint(host.publicKey);
	const jwt = await createHostJWT(
		host.privateKey,
		host.publicKey,
		agent.publicKey,
		thumbprint,
		{ path: "/agent/register", body },
	);
	return { body, jwt };
}

async function expectReplay(res: Response) {
	const out = await json<{ error?: string }>(res);
	expect(res.status, JSON.stringify(out)).toBe(401);
	expect(out.error).toBe("jti_replay");
}

/** A host its owner created on `client`, and one agent registered on it. */
async function ownedHostWithAgent(
	client: Client,
	cookie: string,
	capabilities = ["read_data"],
) {
	const host = await generateTestKeypair();
	const created = await client.authedPost(
		"/host/create",
		{
			name: "owned-host",
			public_key: host.publicKey,
			default_capabilities: ["read_data"],
		},
		cookie,
	);
	expect(created.status).toBe(200);
	const { hostId } = await json<{ hostId: string }>(created);
	const agent = await generateTestKeypair();
	const body = JSON.stringify({
		name: "agent",
		mode: "delegated",
		capabilities,
	});
	const res = await post(
		client,
		"/agent/register",
		body,
		await createHostJWT(
			host.privateKey,
			host.publicKey,
			agent.publicKey,
			hostId,
			{
				path: "/agent/register",
				body,
			},
		),
	);
	const out = await json<{ agent_id: string }>(res);
	expect(res.status, JSON.stringify(out)).toBe(200);
	return { host, hostId, agent, agentId: out.agent_id };
}

describe("a host JWT's jti", () => {
	it("of a first self-registration cannot be replayed once its host exists", async () => {
		const t = await getTestInstance(
			{ plugins: [pluginOptions()] },
			{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
		);
		const client = createTestClient((req) => t.auth.handler(req));
		const host = await generateTestKeypair();
		const { body, jwt } = await selfRegistration(host);

		const first = await post(client, "/agent/register", body, jwt);
		const out = await json<{ agent_id?: string }>(first);
		expect(first.status, JSON.stringify(out)).toBe(200);
		expect(out.agent_id).toEqual(expect.any(String));

		// The host now exists, so the replay takes the known-host path.
		await expectReplay(await post(client, "/agent/register", body, jwt));
	});
});

describe("two instances sharing one database", () => {
	it("refuse at one a self-registration JWT the other accepted", async () => {
		const { first, second } = await twoInstances();
		const { body, jwt } = await selfRegistration(await generateTestKeypair());

		const accepted = await post(first.client, "/agent/register", body, jwt);
		expect(accepted.status).toBe(200);
		await expectReplay(await post(second.client, "/agent/register", body, jwt));
	});

	it("refuse at one a known host's registration JWT the other accepted", async () => {
		const { first, second } = await twoInstances();
		const { headers } = await first.t.signInWithTestUser();
		const { host, hostId } = await ownedHostWithAgent(
			first.client,
			headers.get("cookie") ?? "",
		);
		const agent = await generateTestKeypair();
		const body = JSON.stringify({
			name: "second",
			mode: "delegated",
			capabilities: ["read_data"],
		});
		const jwt = await createHostJWT(
			host.privateKey,
			host.publicKey,
			agent.publicKey,
			hostId,
			{ path: "/agent/register", body },
		);

		const accepted = await post(first.client, "/agent/register", body, jwt);
		expect(accepted.status).toBe(200);
		await expectReplay(await post(second.client, "/agent/register", body, jwt));
	});

	it("refuse at one a device-code JWT the other accepted", async () => {
		const { first, second } = await twoInstances();
		const { headers } = await first.t.signInWithTestUser();
		// write_data is not a default capability: the agent waits for approval,
		// so asking for a device code again is an otherwise valid request.
		const { host, hostId, agentId } = await ownedHostWithAgent(
			first.client,
			headers.get("cookie") ?? "",
			["write_data"],
		);
		const body = JSON.stringify({ agent_id: agentId });
		const jwt = await signTestJWT({
			privateKey: host.privateKey,
			subject: hostId,
			issuer: hostId,
			typ: "host+jwt",
			audience: API,
			request: { path: "/agent/device/code", body },
		});

		const accepted = await post(first.client, "/agent/device/code", body, jwt);
		expect(accepted.status, JSON.stringify(await json(accepted.clone()))).toBe(
			200,
		);
		await expectReplay(
			await post(second.client, "/agent/device/code", body, jwt),
		);
	});

	it("refuse at one a host key proof the other accepted", async () => {
		const { first, second } = await twoInstances();
		const { headers, user } = await first.t.signInWithTestUser();
		const cookie = headers.get("cookie") ?? "";
		const host = await generateTestKeypair();
		// The same request twice: the second would reactivate the user's own
		// host, so only the proof's jti refuses it.
		const body = JSON.stringify({
			name: "proved",
			proof: await hostKeyProof(host, user.id),
		});
		const create = (client: Client) =>
			client.api("/host/create", {
				method: "POST",
				headers: { cookie },
				body,
			});
		expect((await create(first.client)).status).toBe(200);
		const replayed = await create(second.client);
		const out = await json<{ message?: string }>(replayed);
		expect(replayed.status, JSON.stringify(out)).toBe(401);
		expect(out.message).toMatch(/already used/);
	});

	it("with shared secondary storage, refuse at one a registration JWT the other accepted", async () => {
		const { first, second } = await twoInstances(sharedMapStorage());
		const { body, jwt } = await selfRegistration(await generateTestKeypair());

		const accepted = await post(first.client, "/agent/register", body, jwt);
		expect(accepted.status).toBe(200);
		await expectReplay(await post(second.client, "/agent/register", body, jwt));
	});
});

describe("one JWT sent to two instances at the same time", () => {
	/** Both instances get the same request at once: one must refuse it. */
	async function race(
		pair: Awaited<ReturnType<typeof twoInstances>>,
		path: string,
		body: string,
		headers: Record<string, string>,
	) {
		const send = (client: Client) =>
			client.api(path, { method: "POST", headers, body });
		const answers = await Promise.all([
			send(pair.first.client),
			send(pair.second.client),
		]);
		const outs = await Promise.all(
			answers.map(async (res) => ({
				status: res.status,
				body: await json<Record<string, unknown>>(res),
			})),
		);
		expect(
			outs.filter((o) => o.status < 300),
			JSON.stringify(outs),
		).toHaveLength(1);
		const won = outs.find((o) => o.status < 300)!;
		const lost = outs.find((o) => o.status >= 300)!;
		expect(lost.status, JSON.stringify(outs)).toBe(401);
		return { won, lost };
	}
	const bearer = (jwt: string) => ({ authorization: `Bearer ${jwt}` });
	const hostJwt = (
		v: { host: Keypair; hostId: string },
		path: string,
		body: string,
		claims: Record<string, unknown> = {},
	) =>
		signTestJWT({
			privateKey: v.host.privateKey,
			subject: v.hostId,
			issuer: v.hostId,
			typ: "host+jwt",
			audience: API,
			request: { path, body },
			additionalClaims: claims,
		});
	const agentJwt = (
		v: { agent: Keypair; agentId: string },
		path: string,
		body: string,
	) =>
		signTestJWT({
			privateKey: v.agent.privateKey,
			subject: v.agentId,
			audience: API,
			request: { path, body },
		});
	async function owned(capabilities?: string[]) {
		const pair = await twoInstances();
		const { headers, user } = await pair.first.t.signInWithTestUser();
		const cookie = headers.get("cookie") ?? "";
		const v = await ownedHostWithAgent(pair.first.client, cookie, capabilities);
		return { pair, cookie, userId: user.id, ...v };
	}

	it("register: a self-registration and a known host's registration run once", async () => {
		const pair = await twoInstances();
		const { body, jwt } = await selfRegistration(await generateTestKeypair());
		const self = await race(pair, "/agent/register", body, bearer(jwt));
		expect(self.lost.body.error).toBe("jti_replay");

		const { pair: p2, host, hostId } = await owned();
		const known = JSON.stringify({ name: "n", mode: "delegated" });
		const knownJwt = await createHostJWT(
			host.privateKey,
			host.publicKey,
			(await generateTestKeypair()).publicKey,
			hostId,
			{ path: "/agent/register", body: known },
		);
		const r = await race(p2, "/agent/register", known, bearer(knownJwt));
		expect(r.lost.body.error).toBe("jti_replay");
	});

	it("/agent/claim runs once", async () => {
		const pair = await twoInstances();
		const host = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const reg = await selfRegistration(host);
		const registered = await post(
			pair.first.client,
			"/agent/register",
			reg.body,
			reg.jwt,
		);
		const { agent_id: agentId } = await json<{ agent_id: string }>(registered);
		const body = JSON.stringify({ agent_id: agentId });
		const jwt = await signTestJWT({
			privateKey: host.privateKey,
			subject: iss,
			issuer: iss,
			typ: "host+jwt",
			audience: API,
			request: { path: "/agent/claim", body },
			additionalClaims: { host_public_key: host.publicKey },
		});
		const r = await race(pair, "/agent/claim", body, bearer(jwt));
		expect(r.lost.body.error).toBe("jti_replay");
	});

	it("/agent/rotate-key and /host/rotate-key run once", async () => {
		const v = await owned();
		const next = await generateTestKeypair();
		const body = JSON.stringify({
			agent_id: v.agentId,
			public_key: next.publicKey,
		});
		const agentRotation = await race(
			v.pair,
			"/agent/rotate-key",
			body,
			bearer(await hostJwt(v, "/agent/rotate-key", body)),
		);
		expect(agentRotation.lost.body.error).toBe("jti_replay");

		const rotation = await rotateHostKeyBody({
			current: v.host,
			iss: v.hostId,
			next: await generateTestKeypair(),
		});
		const hostRotation = await race(v.pair, "/host/rotate-key", rotation.body, {
			authorization: rotation.authorization,
		});
		expect(hostRotation.lost.body.error).toBe("jti_replay");
	});

	it("/agent/revoke, /host/revoke and /agent/device/code run once", async () => {
		const pending = await owned(["write_data"]);
		const code = JSON.stringify({ agent_id: pending.agentId });
		const device = await race(
			pending.pair,
			"/agent/device/code",
			code,
			bearer(await hostJwt(pending, "/agent/device/code", code)),
		);
		expect(device.lost.body.error).toBe("jti_replay");

		const v = await owned();
		const revokeAgent = JSON.stringify({ agent_id: v.agentId });
		const agentRevoked = await race(
			v.pair,
			"/agent/revoke",
			revokeAgent,
			bearer(await hostJwt(v, "/agent/revoke", revokeAgent)),
		);
		expect(agentRevoked.lost.body.error).toBe("jti_replay");
		const revokeHost = JSON.stringify({ host_id: v.hostId });
		const hostRevoked = await race(
			v.pair,
			"/host/revoke",
			revokeHost,
			bearer(await hostJwt(v, "/host/revoke", revokeHost)),
		);
		expect(hostRevoked.lost.body.error).toBe("jti_replay");
	});

	it("/host/enroll with one proof runs once", async () => {
		const pair = await twoInstances();
		const { headers } = await pair.first.t.signInWithTestUser();
		const created = await pair.first.client.authedPost(
			"/host/create",
			{ name: "to-enroll" },
			headers.get("cookie") ?? "",
		);
		const { enrollmentToken } = await json<{ enrollmentToken: string }>(
			created,
		);
		expect(enrollmentToken).toEqual(expect.any(String));
		const key = await generateTestKeypair();
		const body = JSON.stringify({
			token: enrollmentToken,
			proof: await hostKeyProof(key, enrollmentToken, {
				htu: `${API}/host/enroll`,
			}),
		});
		const r = await race(pair, "/host/enroll", body, {});
		expect(r.lost.body.error).toBe("invalid_host_key_proof");
		expect(r.lost.body.message).toMatch(/already used/);
	});

	it("/agent/ciba/authorize and /agent/request-capability ask the user once", async () => {
		const v = await owned();
		const ciba = JSON.stringify({
			login_hint: "test@test.com",
			capabilities: ["write_data"],
			agent_id: v.agentId,
		});
		const asked = await race(
			v.pair,
			"/agent/ciba/authorize",
			ciba,
			bearer(await hostJwt(v, "/agent/ciba/authorize", ciba)),
		);
		expect(asked.lost.body.error).toBe("jti_replay");
		const context = await v.pair.first.t.auth.$context;
		const cibaRequests = await context.adapter.count({
			model: "approvalRequest",
			where: [{ field: "agentId", value: v.agentId }],
		});
		// One prompt for the user, not one per instance.
		expect(cibaRequests).toBe(1);

		const request = JSON.stringify({ capabilities: ["write_data"] });
		const requested = await race(
			v.pair,
			"/agent/request-capability",
			request,
			bearer(await agentJwt(v, "/agent/request-capability", request)),
		);
		expect(requested.lost.body.error).toBe("jti_replay");
		expect(
			await context.adapter.count({
				model: "approvalRequest",
				where: [{ field: "agentId", value: v.agentId }],
			}),
		).toBe(cibaRequests + 1);
	});

	it("/capability/execute and /capability/batch-execute run once with shared secondary storage", async () => {
		const pair = await twoInstances(sharedMapStorage());
		const { headers } = await pair.first.t.signInWithTestUser();
		const v = await ownedHostWithAgent(
			pair.first.client,
			headers.get("cookie") ?? "",
		);
		executed.length = 0;
		const one = JSON.stringify({ capability: "read_data" });
		const r = await race(
			pair,
			"/capability/execute",
			one,
			bearer(await agentJwt(v, "/capability/execute", one)),
		);
		expect(r.lost.body.error).toBe("jti_replay");
		const batch = JSON.stringify({ requests: [{ capability: "read_data" }] });
		const b = await race(
			pair,
			"/capability/batch-execute",
			batch,
			bearer(await agentJwt(v, "/capability/batch-execute", batch)),
		);
		expect(b.lost.body.error).toBe("jti_replay");
		expect(executed).toEqual(["read_data", "read_data"]);
	});
});
