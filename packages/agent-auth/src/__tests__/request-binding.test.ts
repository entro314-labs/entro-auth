import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	BASE,
	createTestClient,
	generateTestKeypair,
	hostKeyProof,
	json,
	signTestJWT,
} from "./helpers";

/**
 * Agent JWTs, host JWTs and host key proofs are bound to this server's
 * configured base URL, not to whatever host a request names.
 */

async function setup() {
	const t = await getTestInstance(
		{ plugins: [agentAuth({ modes: ["delegated", "autonomous"] })] },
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
					})}`,
				},
			}),
		);
		expect(status.status).toBe(401);
		expect(BASE).not.toBe(attackerOrigin);
	});
});

describe("the plugin", () => {
	it("refuses to start without a configured base URL", async () => {
		await expect(
			getTestInstance({ baseURL: undefined, plugins: [agentAuth()] }),
		).rejects.toThrow(/needs a configured base URL/);
	});
});
