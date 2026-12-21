import type { GenericEndpointContext } from "@entro-auth/core";
import { base64Url } from "@entro-auth/core/utils/base64";
import { isRecord } from "@entro-auth/core/utils/is-record";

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
 * What an approval does, as a digest a challenge is bound to: the kind of
 * approval (approving pending grants, claiming an autonomous agent, or
 * granting capabilities directly), the agent's activation, the outcome of each
 * grant it touches (an approval activates the grants it names and denies the
 * other pending ones), and the lifetime it gives them. A grant added after the
 * challenge was issued, an answer for other capabilities, or another `ttl`
 * changes it.
 */
export async function approvalScope(approval: {
	action: "approve" | "claim" | "grant";
	activatesAgent: boolean;
	grants: Array<{ id: string; approve: boolean }>;
	ttl: number | null;
}): Promise<string> {
	const canonical = JSON.stringify({
		action: approval.action,
		activatesAgent: approval.activatesAgent,
		grants: approval.grants
			.map((g) => `${g.id}:${g.approve ? "approve" : "deny"}`)
			.sort(),
		ttl: approval.ttl,
	});
	const digest = await globalThis.crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(canonical),
	);
	return base64Url.encode(new Uint8Array(digest), { padding: false });
}

/**
 * Stores the WebAuthn challenge of an approval as a verification value, so
 * whichever instance receives the answer can read it: Workers isolates,
 * serverless functions and processes behind a load balancer share no memory.
 *
 * The challenge is bound to the user and the agent it was issued for (its
 * identifier) and to the approval's {@link approvalScope} (its value). Issuing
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
	challenge: { challenge: string; scope: string },
): Promise<void> {
	const stored = await adapter.createVerificationValue({
		identifier: identifier(binding.userId, binding.agentId),
		value: JSON.stringify(challenge),
		expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
	});
	if (!stored) {
		throw new Error(
			"[agent-auth] a verification.create.before hook refused to store the WebAuthn approval challenge",
		);
	}
}

/**
 * Reads the approval's challenge and its scope exactly once, through the
 * framework's single-use `consumeVerificationValue`: of concurrent answers,
 * one gets the challenge and the rest get null. Returns null for a challenge
 * that was never issued, already answered or has expired. The caller compares
 * the scope; a mismatch has spent the challenge all the same.
 */
export async function consumeApprovalChallenge(
	adapter: InternalAdapter,
	binding: { userId: string; agentId: string },
): Promise<{ challenge: string; scope: string } | null> {
	const row = await adapter.consumeVerificationValue(
		identifier(binding.userId, binding.agentId),
	);
	if (!row) return null;
	try {
		const parsed: unknown = JSON.parse(row.value);
		return isRecord(parsed) &&
			typeof parsed.challenge === "string" &&
			typeof parsed.scope === "string"
			? { challenge: parsed.challenge, scope: parsed.scope }
			: null;
	} catch {
		return null;
	}
}
