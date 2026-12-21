import { passkey } from "@entro-auth/passkey";
import { entroAuth } from "entro-auth";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAuthenticator } from "../../../passkey/test/webauthn";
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

const ORIGIN = "http://localhost:3000";
const CHALLENGE_GONE =
	"WebAuthn challenge expired or not found. Request a new challenge.";
const OTHER_APPROVAL =
	"WebAuthn challenge was issued for a different approval: the answer differs in";
const IN_CAPABILITIES = "capabilities (the grants approved or denied)";

const agentAuthOptions: AgentAuthOptions = {
	capabilities: [
		{ name: "read_data", description: "Read user data" },
		{
			name: "delete_project",
			description: "Delete a project permanently",
			approvalStrength: "webauthn",
		},
		{
			name: "export_data",
			description: "Export every project",
			approvalStrength: "webauthn",
		},
	],
	defaultHostCapabilities: ["read_data"],
	allowDynamicHostRegistration: true,
	proofOfPresence: { enabled: true, rpId: "localhost", origin: ORIGIN },
};

type ApproveBody = {
	status?: string;
	error?: string;
	message?: string;
	webauthn_options?: { challenge: string };
};

type Client = ReturnType<typeof createTestClient>;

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
	const context = await t.auth.$context;

	/** Signs `headers`' user up for a passkey; returns its authenticator. */
	const registerPasskey = async (headers: Headers) => {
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
		return {
			cookie: headers.get("cookie") ?? "",
			answer: (challenge: string) =>
				authenticator.assert(challenge, { origin: ORIGIN, userVerified: true }),
		};
	};

	const { headers } = await t.signInWithTestUser();
	const user = await registerPasskey(headers);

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
		user.cookie,
	);
	const { hostId } = await json<{ hostId: string }>(createRes);

	type Agent = { agentId: string; userCode: string };

	const userCodeOf = (body: Record<string, unknown>) =>
		(body.approval as Record<string, unknown>).user_code as string;

	/** An agent of the user's host, waiting for approval of `capabilities`. */
	const newAgent = async (
		capabilities = ["read_data", "delete_project"],
	): Promise<Agent> => {
		const { agentId, body } = await first.registerAgentViaHost({
			hostKeypair,
			agentKeypair: await generateTestKeypair(),
			hostId,
			capabilities,
		});
		return { agentId, userCode: userCodeOf(body) };
	};

	/** An agent of a host no user owns yet, so any signed-in user may approve it. */
	const unownedAgent = async (): Promise<Agent> => {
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
		const res = await first.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${jwt}` },
			body: JSON.stringify({ name: "Unowned", capabilities: ["read_data"] }),
		});
		const body = await json<Record<string, unknown>>(res);
		expect(res.ok).toBe(true);
		return { agentId: body.agent_id as string, userCode: userCodeOf(body) };
	};

	const agent = await newAgent();

	const approve = async (
		client: Client,
		opts: {
			webauthnResponse?: unknown;
			capabilities?: string[];
			target?: Agent;
			cookie?: string;
		} = {},
	) => {
		const target = opts.target ?? agent;
		const res = await client.authedPost(
			"/agent/approve-capability",
			{
				agent_id: target.agentId,
				action: "approve",
				user_code: target.userCode,
				...(opts.capabilities ? { capabilities: opts.capabilities } : {}),
				...(opts.webauthnResponse
					? { webauthn_response: opts.webauthnResponse }
					: {}),
			},
			opts.cookie ?? user.cookie,
		);
		return { res, body: await json<ApproveBody>(res) };
	};

	const issueChallenge = async (
		client: Client,
		opts: { capabilities?: string[]; target?: Agent; cookie?: string } = {},
	) => {
		const { body } = await approve(client, opts);
		// The handler answers this 403 body with status 200, like the other
		// `ctx.json(..., { status })` replies of the approval endpoint.
		expect(body.error).toBe("webauthn_required");
		return body.webauthn_options!.challenge;
	};

	const grantStatus = async (agentId: string, capability: string) =>
		(
			await context.adapter.findMany<{ capability: string; status: string }>({
				model: "agentCapabilityGrant",
				where: [{ field: "agentId", value: agentId }],
			})
		).find((g) => g.capability === capability)?.status;

	return {
		t,
		context,
		first,
		other,
		approve,
		issueChallenge,
		answer: user.answer,
		agent,
		agentId: agent.agentId,
		userCode: agent.userCode,
		cookie: user.cookie,
		newAgent,
		unownedAgent,
		registerPasskey,
		grantStatus,
	};
}

describe("WebAuthn proof-of-presence challenges", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("are answered on another instance than the one that issued them", async () => {
		const {
			first,
			other,
			approve,
			issueChallenge,
			answer,
			agentId,
			grantStatus,
		} = await setup();

		const challenge = await issueChallenge(first);
		const { res, body } = await approve(other, {
			webauthnResponse: await answer(challenge),
		});

		expect(body.status).toBe("approved");
		expect(res.ok).toBe(true);
		expect(await grantStatus(agentId, "delete_project")).toBe("active");
	});

	it("are refused the second time, on any instance", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		// The first answer names a credential the user does not have: the
		// challenge is spent before the credential is looked up.
		const wrongCredential = await approve(other, {
			webauthnResponse: {
				...assertion,
				id: "unknown-credential",
				rawId: "unknown-credential",
			},
		});
		expect(wrongCredential.body.message).toBe(
			"WebAuthn credential not recognized.",
		);

		const replay = await approve(first, { webauthnResponse: assertion });
		expect(replay.res.ok).toBe(false);
		expect(replay.body.error).toBe("webauthn_verification_failed");
		expect(replay.body.message).toBe(CHALLENGE_GONE);
	});

	/**
	 * Single use within one process, on SQLite: two requests race on the same
	 * database through two auth instances. This does not show atomicity across
	 * processes; that rests on `consumeVerificationValue`'s delete-and-return.
	 */
	it("are used once when two instances answer at the same time", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		const results = await Promise.all([
			approve(first, { webauthnResponse: assertion }),
			approve(other, { webauthnResponse: assertion }),
		]);

		expect(results.filter((r) => r.body.status === "approved")).toHaveLength(1);
		const refused = results.filter((r) => !r.res.ok);
		expect(refused).toHaveLength(1);
		// The loser lost the challenge, not some later check.
		expect(refused[0]!.body.message).toBe(CHALLENGE_GONE);
	});

	it("are accepted just inside the two-minute window", async () => {
		const { first, other, approve, issueChallenge, answer } = await setup();

		vi.useFakeTimers({ toFake: ["Date"] });
		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		vi.setSystemTime(Date.now() + 119_000);

		const inTime = await approve(other, { webauthnResponse: assertion });
		expect(inTime.body.status).toBe("approved");
	});

	it("are refused once expired, on the instance that issued them too", async () => {
		const { first, approve, issueChallenge, answer } = await setup();

		vi.useFakeTimers({ toFake: ["Date"] });
		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);
		vi.setSystemTime(Date.now() + 121_000);

		const late = await approve(first, { webauthnResponse: assertion });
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

describe("A WebAuthn approval challenge is bound to the approval it was issued for", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	async function twoPending() {
		const ctx = await setup();
		const target = await ctx.newAgent([
			"read_data",
			"delete_project",
			"export_data",
		]);
		return { ...ctx, target };
	}

	it("is refused for every pending grant when issued for one, and is spent", async () => {
		const {
			first,
			other,
			approve,
			issueChallenge,
			answer,
			target,
			grantStatus,
		} = await twoPending();

		const challenge = await issueChallenge(first, {
			target,
			capabilities: ["delete_project"],
		});
		const assertion = await answer(challenge);

		const widened = await approve(other, {
			target,
			webauthnResponse: assertion,
		});
		expect(widened.res.ok).toBe(false);
		expect(widened.body.message).toContain(OTHER_APPROVAL);
		expect(widened.body.message).toContain(IN_CAPABILITIES);
		expect(await grantStatus(target.agentId, "delete_project")).toBe("pending");
		expect(await grantStatus(target.agentId, "export_data")).toBe("pending");

		const retry = await approve(first, {
			target,
			capabilities: ["delete_project"],
			webauthnResponse: assertion,
		});
		expect(retry.body.message).toBe(CHALLENGE_GONE);
	});

	it("is refused for a larger set of capabilities", async () => {
		const { first, approve, issueChallenge, answer, target, grantStatus } =
			await twoPending();

		const challenge = await issueChallenge(first, {
			target,
			capabilities: ["delete_project"],
		});
		const res = await approve(first, {
			target,
			capabilities: ["delete_project", "export_data"],
			webauthnResponse: await answer(challenge),
		});
		expect(res.res.ok).toBe(false);
		expect(res.body.message).toContain(OTHER_APPROVAL);
		expect(res.body.message).toContain(IN_CAPABILITIES);
		expect(await grantStatus(target.agentId, "export_data")).toBe("pending");
	});

	it("is refused for another grant lifetime", async () => {
		const { first, issueChallenge, answer, agent, cookie, grantStatus } =
			await setup();
		const challenge = await issueChallenge(first, {});
		const res = await first.authedPost(
			"/agent/approve-capability",
			{
				agent_id: agent.agentId,
				action: "approve",
				user_code: agent.userCode,
				ttl: 3600,
				webauthn_response: await answer(challenge),
			},
			cookie,
		);
		expect(res.ok).toBe(false);
		const { message } = await json<{ message: string }>(res);
		expect(message).toContain(OTHER_APPROVAL);
		expect(message).toContain("ttl");
		expect(await grantStatus(agent.agentId, "delete_project")).toBe("pending");
	});

	it("issued for an approval cannot grant capabilities directly", async () => {
		const { first, issueChallenge, answer, agent, cookie, grantStatus } =
			await setup();
		const challenge = await issueChallenge(first, {});
		const res = await first.authedPost(
			"/agent/grant-capability",
			{
				agent_id: agent.agentId,
				capabilities: ["delete_project"],
				webauthn_response: await answer(challenge),
			},
			cookie,
		);
		expect(res.ok).toBe(false);
		const { message } = await json<{ message: string }>(res);
		expect(message).toContain(OTHER_APPROVAL);
		expect(message).toContain("kind of approval");
		expect(await grantStatus(agent.agentId, "delete_project")).toBe("pending");
	});

	it("lets the owner grant a capability that needs proof of presence", async () => {
		const { first, other, answer, agent, cookie, grantStatus } = await setup();
		const asked = await first.authedPost(
			"/agent/grant-capability",
			{ agent_id: agent.agentId, capabilities: ["export_data"] },
			cookie,
		);
		const body = await json<ApproveBody>(asked);
		expect(body.error).toBe("webauthn_required");
		const res = await other.authedPost(
			"/agent/grant-capability",
			{
				agent_id: agent.agentId,
				capabilities: ["export_data"],
				webauthn_response: await answer(body.webauthn_options!.challenge),
			},
			cookie,
		);
		expect(res.ok).toBe(true);
		expect(await grantStatus(agent.agentId, "export_data")).toBe("active");
	});

	it("does not approve a grant added after it was issued", async () => {
		const {
			first,
			approve,
			issueChallenge,
			answer,
			agentId,
			context,
			grantStatus,
		} = await setup();

		const challenge = await issueChallenge(first);
		// The agent asks for another capability while the user answers.
		const now = new Date();
		await context.adapter.create({
			model: "agentCapabilityGrant",
			data: {
				agentId,
				capability: "export_data",
				status: "pending",
				createdAt: now,
				updatedAt: now,
			},
		});

		const res = await approve(first, {
			webauthnResponse: await answer(challenge),
		});
		// The device request named only what was pending when it was made: the
		// approval acts on that, and the grant added since is left pending.
		expect(res.body.status).toBe("approved");
		expect(await grantStatus(agentId, "delete_project")).toBe("active");
		expect(await grantStatus(agentId, "export_data")).toBe("pending");
	});

	it("approves exactly what it was issued for", async () => {
		const {
			first,
			other,
			approve,
			issueChallenge,
			answer,
			target,
			grantStatus,
		} = await twoPending();

		const challenge = await issueChallenge(first, {
			target,
			capabilities: ["delete_project"],
		});
		const res = await approve(other, {
			target,
			capabilities: ["delete_project"],
			webauthnResponse: await answer(challenge),
		});
		expect(res.body.status).toBe("approved");
		expect(await grantStatus(target.agentId, "delete_project")).toBe("active");
		// Approving a subset denies the rest of the pending grants, as it does
		// without proof of presence.
		expect(await grantStatus(target.agentId, "export_data")).toBe("denied");
	});

	it("cannot be used for another agent, and stays usable for its own", async () => {
		const { first, approve, issueChallenge, answer, agent, newAgent } =
			await setup();
		const otherAgent = await newAgent();

		const challenge = await issueChallenge(first);
		const assertion = await answer(challenge);

		const elsewhere = await approve(first, {
			target: otherAgent,
			webauthnResponse: assertion,
		});
		expect(elsewhere.res.ok).toBe(false);
		expect(elsewhere.body.message).toBe(CHALLENGE_GONE);

		const own = await approve(first, {
			target: agent,
			webauthnResponse: assertion,
		});
		expect(own.body.status).toBe("approved");
	});

	it("cannot be used by another user, and stays usable for its own", async () => {
		const {
			t,
			first,
			approve,
			issueChallenge,
			answer,
			unownedAgent,
			registerPasskey,
		} = await setup();
		const target = await unownedAgent();

		const challenge = await issueChallenge(first, { target });
		const assertion = await answer(challenge);

		await t.client.signUp.email({
			email: "second@test.com",
			password: "second-password",
			name: "Second",
		});
		const { headers } = await t.signInWithUser(
			"second@test.com",
			"second-password",
		);
		const secondUser = await registerPasskey(headers);

		const otherUser = await approve(first, {
			target,
			cookie: secondUser.cookie,
			webauthnResponse: assertion,
		});
		expect(otherUser.res.ok).toBe(false);
		expect(otherUser.body.message).toBe(CHALLENGE_GONE);

		const own = await approve(first, { target, webauthnResponse: assertion });
		expect(own.body.status).toBe("approved");
	});
});
