import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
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
 * A host is identified by its key: the thumbprint the server computes from the
 * key that verified the host JWT (§4.2). Nothing the client puts in a key or a
 * token (`kid`, `iss`) may select another host.
 *
 * @see https://www.rfc-editor.org/rfc/rfc7638
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

const CAPABILITIES = [{ name: "read_data", description: "Read user data" }];

async function setup(options?: Partial<AgentAuthOptions>) {
	const t = await getTestInstance(
		{
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					capabilities: CAPABILITIES,
					modes: ["delegated", "autonomous"],
					...options,
				}),
			],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const client = createTestClient((req) => t.auth.handler(req));
	const { headers, user } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";
	const context = await t.auth.$context;

	/** A host the signed-in user owns, with a key whose kid is its thumbprint. */
	const victimHost = async () => {
		const keypair = await generateTestKeypair();
		const kid = await computeThumbprint(keypair.publicKey);
		const res = await client.authedPost(
			"/host/create",
			{
				name: "Victim",
				public_key: { ...keypair.publicKey, kid },
				default_capabilities: ["read_data"],
			},
			cookie,
		);
		expect(res.ok).toBe(true);
		const { hostId } = await json<{ hostId: string }>(res);
		return { keypair, kid, hostId };
	};

	const agentsNamed = (name: string) =>
		context.adapter.findMany<{
			hostId: string;
			userId: string | null;
			status: string;
		}>({ model: "agent", where: [{ field: "name", value: name }] });

	return { t, client, cookie, user, context, victimHost, agentsNamed };
}

/** A host JWT signed by `signer`, carrying `hostPublicKey` for registration. */
async function hostJWT(opts: {
	signer: Keypair;
	iss: string;
	hostPublicKey?: AgentJWK;
	kid?: string;
	claims?: Record<string, unknown>;
}) {
	return signTestJWT({
		privateKey: opts.signer.privateKey,
		subject: opts.iss,
		issuer: opts.iss,
		typ: "host+jwt",
		audience: BASE,
		...(opts.kid ? { kid: opts.kid } : {}),
		additionalClaims: {
			...(opts.hostPublicKey ? { host_public_key: opts.hostPublicKey } : {}),
			agent_public_key: (await generateTestKeypair()).publicKey,
			...opts.claims,
		},
	});
}

function register(
	client: ReturnType<typeof createTestClient>,
	jwt: string,
	name: string,
	mode: "delegated" | "autonomous" = "delegated",
) {
	return client.api("/agent/register", {
		method: "POST",
		headers: { authorization: `Bearer ${jwt}` },
		body: JSON.stringify({ name, capabilities: ["read_data"], mode }),
	});
}

describe("host identity", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("is not taken from a kid copied into another key", async () => {
		const { client, victimHost, agentsNamed } = await setup();
		const victim = await victimHost();
		const attacker = await generateTestKeypair();

		const res = await register(
			client,
			await hostJWT({
				signer: attacker,
				iss: `attacker-${crypto.randomUUID()}`,
				hostPublicKey: { ...attacker.publicKey, kid: victim.kid },
			}),
			"evil",
		);

		expect(res.ok).toBe(false);
		expect(res.status).toBe(401);
		const agents = await agentsNamed("evil");
		expect(agents.filter((a) => a.hostId === victim.hostId)).toEqual([]);
	});

	it("is the thumbprint of the key that signed, even when the key names another host's kid", async () => {
		const { client, user, victimHost, agentsNamed } = await setup();
		const victim = await victimHost();
		const attacker = await generateTestKeypair();
		const attackerThumbprint = await computeThumbprint(attacker.publicKey);

		const res = await register(
			client,
			await hostJWT({
				signer: attacker,
				iss: attackerThumbprint,
				hostPublicKey: { ...attacker.publicKey, kid: victim.kid },
			}),
			"evil-own-iss",
		);

		expect(res.ok).toBe(true);
		const body = await json<{ host_id: string }>(res);
		expect(body.host_id).not.toBe(victim.hostId);
		const [agent] = await agentsNamed("evil-own-iss");
		expect(agent?.hostId).not.toBe(victim.hostId);
		expect(agent?.userId).not.toBe(user.id);
		expect(agent?.status).not.toBe("active");
	});

	it("needs iss to be the signing key's thumbprint on dynamic registration", async () => {
		const { client } = await setup();
		const host = await generateTestKeypair();
		const res = await register(
			client,
			await hostJWT({
				signer: host,
				iss: "not-the-thumbprint",
				hostPublicKey: host.publicKey,
			}),
			"wrong-iss",
		);
		expect(res.status).toBe(401);
		expect((await json<{ error: string }>(res)).error).toBe("invalid_jwt");
	});

	it("of a known host is not borrowed with another key, by id or by thumbprint", async () => {
		const { client, victimHost } = await setup({
			allowDynamicHostRegistration: false,
		});
		const victim = await victimHost();
		const attacker = await generateTestKeypair();

		for (const iss of [victim.hostId, victim.kid]) {
			const res = await register(
				client,
				await hostJWT({
					signer: attacker,
					iss,
					hostPublicKey: { ...attacker.publicKey, kid: victim.kid },
				}),
				"evil-known",
			);
			expect(res.status).toBe(401);
			expect((await json<{ error: string }>(res)).error).toBe("invalid_jwt");
		}
	});

	it("is not taken from a kid that names a key in another host's JWKS", async () => {
		const { client, agentsNamed } = await setup();
		const victim = await generateTestKeypair();
		const victimJwks = "https://victim.example.com/jwks.json";
		vi.spyOn(globalThis, "fetch").mockImplementation(
			async () =>
				new Response(
					JSON.stringify({
						keys: [{ ...victim.publicKey, kid: "victim-key" }],
					}),
					{ status: 200 },
				),
		);
		const victimThumbprint = await computeThumbprint(victim.publicKey);
		const victimRes = await register(
			client,
			await hostJWT({
				signer: victim,
				iss: victimThumbprint,
				kid: "victim-key",
				hostPublicKey: { ...victim.publicKey, kid: "victim-key" },
				claims: { host_jwks_url: victimJwks },
			}),
			"victim-agent",
			"autonomous",
		);
		expect(victimRes.ok).toBe(true);
		const { host_id: victimHostId } = await json<{ host_id: string }>(
			victimRes,
		);

		const attacker = await generateTestKeypair();
		const attackRes = await register(
			client,
			await hostJWT({
				signer: attacker,
				iss: await computeThumbprint(attacker.publicKey),
				hostPublicKey: { ...attacker.publicKey, kid: "victim-key" },
			}),
			"evil-jwks",
			"autonomous",
		);
		const [agent] = await agentsNamed("evil-jwks");
		if (attackRes.ok) {
			expect((await json<{ host_id: string }>(attackRes)).host_id).not.toBe(
				victimHostId,
			);
		}
		expect(agent?.hostId).not.toBe(victimHostId);
	});

	it("written by a user who copies another key's thumbprint into kid does not capture that key", async () => {
		const { client, cookie, user, agentsNamed } = await setup();
		const victim = await generateTestKeypair();
		const victimThumbprint = await computeThumbprint(victim.publicKey);

		const decoy = await generateTestKeypair();
		const created = await client.authedPost(
			"/host/create",
			{
				name: "Decoy",
				public_key: { ...decoy.publicKey, kid: victimThumbprint },
				default_capabilities: ["read_data"],
			},
			cookie,
		);
		expect(created.ok).toBe(true);
		const { hostId: decoyHostId } = await json<{ hostId: string }>(created);

		const res = await register(
			client,
			await hostJWT({
				signer: victim,
				iss: victimThumbprint,
				hostPublicKey: { ...victim.publicKey, kid: victimThumbprint },
			}),
			"captured",
		);

		expect(res.ok).toBe(true);
		expect((await json<{ host_id: string }>(res)).host_id).not.toBe(
			decoyHostId,
		);
		const [agent] = await agentsNamed("captured");
		expect(agent?.userId).not.toBe(user.id);
	});
});

describe("claiming an autonomous agent", () => {
	async function autonomousVictim(client: ReturnType<typeof createTestClient>) {
		const victim = await generateTestKeypair();
		const kid = await computeThumbprint(victim.publicKey);
		const res = await register(
			client,
			await hostJWT({
				signer: victim,
				iss: kid,
				hostPublicKey: { ...victim.publicKey, kid },
			}),
			"autonomous-victim",
			"autonomous",
		);
		expect(res.ok).toBe(true);
		const body = await json<{ agent_id: string; host_id: string }>(res);
		return { kid, agentId: body.agent_id, hostId: body.host_id };
	}

	function claim(
		client: ReturnType<typeof createTestClient>,
		jwt: string,
		agentId: string,
	) {
		return client.api("/agent/claim", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body: JSON.stringify({ agent_id: agentId }),
		});
	}

	it("is not possible with a kid copied from the agent's host", async () => {
		const { client } = await setup();
		const victim = await autonomousVictim(client);
		const attacker = await generateTestKeypair();

		const res = await claim(
			client,
			await hostJWT({
				signer: attacker,
				iss: `attacker-${crypto.randomUUID()}`,
				hostPublicKey: { ...attacker.publicKey, kid: victim.kid },
			}),
			victim.agentId,
		);
		expect(res.ok).toBe(false);
		expect(res.status).toBe(401);
	});

	it("is refused to a host that is not the agent's host", async () => {
		const { client } = await setup();
		const victim = await autonomousVictim(client);
		const other = await generateTestKeypair();

		const res = await claim(
			client,
			await hostJWT({
				signer: other,
				iss: await computeThumbprint(other.publicKey),
				hostPublicKey: other.publicKey,
			}),
			victim.agentId,
		);
		expect(res.status).toBe(404);
	});

	it("still works from the agent's own host", async () => {
		const { client } = await setup();
		const victim = await generateTestKeypair();
		const kid = await computeThumbprint(victim.publicKey);
		const regRes = await register(
			client,
			await hostJWT({
				signer: victim,
				iss: kid,
				hostPublicKey: { ...victim.publicKey, kid },
			}),
			"own-claim",
			"autonomous",
		);
		const { agent_id: agentId } = await json<{ agent_id: string }>(regRes);

		const res = await claim(
			client,
			await hostJWT({ signer: victim, iss: kid }),
			agentId,
		);
		expect(res.ok).toBe(true);
		expect((await json<{ agent_id: string }>(res)).agent_id).toBe(agentId);
	});
});

describe("CIBA requests", () => {
	it("name only an agent of the requesting host", async () => {
		const { client, cookie, user, victimHost } = await setup({
			approvalMethods: ["ciba", "device_authorization"],
		});
		const victim = await victimHost();
		const regRes = await register(
			client,
			await hostJWT({ signer: victim.keypair, iss: victim.hostId }),
			"ciba-victim",
		);
		const { agent_id: victimAgentId } = await json<{ agent_id: string }>(
			regRes,
		);

		const other = await generateTestKeypair();
		const otherCreated = await client.authedPost(
			"/host/create",
			{ name: "Other", public_key: other.publicKey },
			cookie,
		);
		const { hostId: otherHostId } = await json<{ hostId: string }>(
			otherCreated,
		);

		const res = await client.api("/agent/ciba/authorize", {
			method: "POST",
			headers: {
				authorization: `Bearer ${await hostJWT({ signer: other, iss: otherHostId })}`,
			},
			body: JSON.stringify({
				login_hint: user.email,
				agent_id: victimAgentId,
			}),
		});
		expect(res.status).toBe(404);
	});
});
