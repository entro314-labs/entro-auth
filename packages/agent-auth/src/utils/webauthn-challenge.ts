import type { GenericEndpointContext } from "@entro-auth/core";

/** How long an approval's WebAuthn challenge can be answered. */
const CHALLENGE_TTL_MS = 120_000; // 2 minutes
const PREFIX = "agent-auth:webauthn:";

type InternalAdapter = Pick<
	GenericEndpointContext["context"]["internalAdapter"],
	"createVerificationValue" | "consumeVerificationValue"
>;

function identifier(userId: string, agentId: string): string {
	return `${PREFIX}${userId}:${agentId}`;
}

/**
 * Stores the WebAuthn challenge of an approval as a verification value, so
 * whichever instance receives the answer can read it: Workers isolates,
 * serverless functions and processes behind a load balancer share no memory.
 *
 * The challenge is bound to the user and the agent it was issued for. Issuing
 * a new one supersedes the last: {@link consumeApprovalChallenge} returns only
 * the latest and discards older ones.
 *
 * `createVerificationValue` resolves to null, without an error, when a
 * `databaseHooks.verification.create.before` hook refuses the write. Offering
 * that challenge to the user would only fail when they answer it, so this
 * throws instead.
 */
export async function storeApprovalChallenge(
	adapter: InternalAdapter,
	binding: { userId: string; agentId: string },
	challenge: string,
): Promise<void> {
	const stored = await adapter.createVerificationValue({
		identifier: identifier(binding.userId, binding.agentId),
		value: challenge,
		expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
	});
	if (!stored) {
		throw new Error(
			"[agent-auth] a verification.create.before hook refused to store the WebAuthn approval challenge",
		);
	}
}

/**
 * Reads the approval's challenge exactly once, through the framework's
 * single-use `consumeVerificationValue`: of concurrent answers, one gets the
 * challenge and the rest get null. Returns null for a challenge that was never
 * issued, already answered or has expired.
 */
export async function consumeApprovalChallenge(
	adapter: InternalAdapter,
	binding: { userId: string; agentId: string },
): Promise<string | null> {
	const row = await adapter.consumeVerificationValue(
		identifier(binding.userId, binding.agentId),
	);
	return row?.value ?? null;
}
