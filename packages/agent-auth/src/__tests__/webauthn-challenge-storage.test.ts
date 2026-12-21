import { passkey } from "@entro-auth/passkey";
import { entroAuth } from "entro-auth";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAuthenticator } from "../../../passkey/test/webauthn";
import type { AgentAuthOptions } from "../types";
import {
	agentAuth,
	agentAuthClientPlugin,
	createTestClient,
	generateTestKeypair,
	json,
} from "./helpers";

const ORIGIN = "http://localhost:3000";
const CHALLENGE_GONE =
	"WebAuthn challenge expired or not found. Request a new challenge.";

const agentAuthOptions: AgentAuthOptions = {
	capabilities: [
		{ name: "read_data", description: "Read user data" },
		{
			name: "delete_project",
			description: "Delete a project permanently",
			approvalStrength: "webauthn",
		},
	],
	defaultHostCapabilities: ["read_data"],
	proofOfPresence: { enabled: true, rpId: "localhost", origin: ORIGIN },
};

type ApproveBody = {
	status?: string;
	error?: string;
	message?: string;
	webauthn_options?: { challenge: string };
};

/**
 * Two auth instances on one database, each with its own plugin objects, as two
 * Workers isolates or two processes behind a load balancer have. The test user
 * has a passkey from a software authenticator, and an agent waits for approval
 * of a capability that needs proof of presence.
 */
async function setup(extra?: Parameters<typeof getTestInstance>[0]) {
	const t = await getTestInstance(
		{
			baseURL: ORIGIN,
			...extra,
			plugins: [passkey(), agentAuth(agentAuthOptions)],
		},
		{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
	);
	const second = entroAuth({
		...t.auth.options,
		plugins: [passkey(), agentAuth(agentAuthOptions)],
	});

	const { headers } = await t.signInWithTestUser();
	headers.set("origin", ORIGIN);
	const authenticator = await createAuthenticator("localhost");
	const options = await t.client.$fetch<{ challenge: string }>(
		"/passkey/generate-register-options",
		{ method: "GET", headers, onResponse: t.cookieSetter(headers) },
	);
	const registered = await t.client.$fetch("/passkey/verify-registration", {
		method: "POST",
		headers,
		body: {
			response: authenticator.register(options.data!.challenge, {
				origin: ORIGIN,
				userVerified: true,
			}),
		},
	});
	expect(registered.error).toBeNull();
	const cookie = headers.get("cookie") ?? "";

	const first = createTestClient((req) => t.auth.handler(req));
	const other = createTestClient((req) => second.handler(req));

	const hostKeypair = await generateTestKeypair();
	const createRes = await first.authedPost(
		"/host/create",
		{
			name: "Presence Host",
			public_key: hostKeypair.publicKey,
			default_capabilities: ["read_data"],
		},
		cookie,
	);
	const { hostId } = await json<{ hostId: string }>(createRes);
	const { agentId, body } = await first.registerAgentViaHost({
		hostKeypair,
		agentKeypair: await generateTestKeypair(),
		hostId,
		capabilities: ["read_data", "delete_project"],
	});
	const userCode = (body.approval as Record<string, unknown>)
		.user_code as string;

	const approve = async (
		client: ReturnType<typeof createTestClient>,
		webauthnResponse?: unknown,
	) => {
		const res = await client.authedPost(
			"/agent/approve-capability",
			{
				agent_id: agentId,
				action: "approve",
				user_code: userCode,
				...(webauthnResponse ? { webauthn_response: webauthnResponse } : {}),
			},
			cookie,
		);
		return { res, body: await json<ApproveBody>(res) };
	};

	const issueChallenge = async (
		client: ReturnType<typeof createTestClient>,
	) => {
		const { body } = await approve(client);
		// The handler answers this 403 body with status 200, like the other
		// `ctx.json(..., { status })` replies of the approval endpoint.
		expect(body.error).toBe("webauthn_required");
		return body.webauthn_options!.challenge;
	};

	const answer = (challenge: string) =>
		authenticator.assert(challenge, { origin: ORIGIN, userVerified: true });

	return {
		t,
		first,
		other,
		approve,
		issueChallenge,
		answer,
		agentId,
		userCode,
		cookie,
	};
}

describe("WebAuthn proof-of-presence challenges", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("are answered on another instance than the one that issued them", async () => {
		const { first, other, approve, issueChallenge, answer, t, agentId } =
			await setup();

		const challenge = await issueChallenge(first);
		const { res, body } = await approve(other, await answer(challenge));

		expect(body.status).toBe("approved");
		expect(res.ok).toBe(true);
		const grants = await (
			await t.auth.$context
		).adapter.findMany<{
			capability: string;
			status: string;
		}>({
			model: "agentCapabilityGrant",
			where: [{ field: "agentId", value: agentId }],
		});
		expect(grants.find((g) => g.capability === "delete_project")?.status).toBe(
			"active",
		);
	});

	it("are refused the second time, on any instance", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		// The first answer names a credential the user does not have: the
		// challenge is spent before the credential is looked up.
		const wrongCredential = await approve(other, {
			...assertion,
			id: "unknown-credential",
			rawId: "unknown-credential",
		});
		expect(wrongCredential.body.message).toBe(
			"WebAuthn credential not recognized.",
		);

		const replay = await approve(first, assertion);
		expect(replay.res.ok).toBe(false);
		expect(replay.body.error).toBe("webauthn_verification_failed");
		expect(replay.body.message).toBe(CHALLENGE_GONE);
	});

	it("are used once when two instances answer at the same time", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		const results = await Promise.all([
			approve(first, assertion),
			approve(other, assertion),
		]);

		expect(results.filter((r) => r.body.status === "approved")).toHaveLength(1);
		const refused = results.filter((r) => !r.res.ok);
		expect(refused).toHaveLength(1);
		// The loser lost the challenge, not some later check.
		expect(refused[0]!.body.message).toBe(CHALLENGE_GONE);
	});

	it("are refused once expired", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		vi.useFakeTimers({ toFake: ["Date"] });
		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		vi.setSystemTime(Date.now() + 121_000);

		const late = await approve(other, assertion);
		expect(late.res.ok).toBe(false);
		expect(late.body.error).toBe("webauthn_verification_failed");
		expect(late.body.message).toBe(CHALLENGE_GONE);
	});

	it("are not offered when a hook refuses to store them", async () => {
		const { first, agentId, userCode, cookie } = await setup({
			databaseHooks: {
				verification: {
					create: {
						before: async (verification) =>
							verification.identifier.startsWith("agent-auth:webauthn:")
								? false
								: undefined,
					},
				},
			},
		});

		const res = await first.authedPost(
			"/agent/approve-capability",
			{ agent_id: agentId, action: "approve", user_code: userCode },
			cookie,
		);
		expect(res.status).toBe(500);
		expect(await res.text()).not.toContain("webauthn_options");
	});
});
