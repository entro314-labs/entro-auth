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
 * A replay here is the JWT the host sent, captured and sent again unchanged.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

function pluginOptions() {
	return agentAuth({
		capabilities: [
			{ name: "read_data", description: "Read data" },
			{ name: "write_data", description: "Write data" },
		],
		modes: ["delegated", "autonomous"],
		approvalMethods: ["device_authorization"],
		allowDynamicHostRegistration: true,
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
	return { host, hostId, agentId: out.agent_id };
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
