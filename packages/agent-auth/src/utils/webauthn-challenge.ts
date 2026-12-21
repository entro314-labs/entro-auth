import type { GenericEndpointContext } from "@entro-auth/core";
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

/** What an approval does, as its challenge is bound to it. */
export interface ApprovalScope {
	action: "approve" | "claim" | "grant";
	activatesAgent: boolean;
	grants: Array<{ id: string; approve: boolean }>;
	ttl: number | null;
}

/** The canonical form of an {@link ApprovalScope} that a challenge stores. */
export interface StoredApprovalScope {
	action: string;
	activatesAgent: boolean;
	grants: string[];
	ttl: number | null;
}

/**
 * The canonical form of what an approval does: the kind of approval
 * (approving pending grants, claiming an autonomous agent, or granting
 * capabilities directly), the agent's activation, the outcome of each grant it
 * touches (an approval activates the grants it names and denies the other
 * pending ones), and the lifetime it gives them. A grant added after the
 * challenge was issued, an answer for other capabilities, or another `ttl`
 * changes it.
 */
export function approvalScope(approval: ApprovalScope): StoredApprovalScope {
	return {
		action: approval.action,
		activatesAgent: approval.activatesAgent,
		grants: approval.grants
			.map((g) => `${g.id}:${g.approve ? "approve" : "deny"}`)
			.sort(),
		ttl: approval.ttl,
	};
}

/**
 * The parts in which the approval a challenge was issued for and the one an
 * answer would make differ, named as a client sends them; empty when they are
 * the same approval.
 */
export function approvalScopeDifference(
	issued: StoredApprovalScope,
	answered: StoredApprovalScope,
): string[] {
	const differences: string[] = [];
	if (issued.action !== answered.action) differences.push("kind of approval");
	if (issued.activatesAgent !== answered.activatesAgent) {
		differences.push("agent activation");
	}
	if (JSON.stringify(issued.grants) !== JSON.stringify(answered.grants)) {
		differences.push("capabilities (the grants approved or denied)");
	}
	if (issued.ttl !== answered.ttl) differences.push("ttl");
	return differences;
}

function isStoredScope(value: unknown): value is StoredApprovalScope {
	return (
		isRecord(value) &&
		typeof value.action === "string" &&
		typeof value.activatesAgent === "boolean" &&
		Array.isArray(value.grants) &&
		value.grants.every((g) => typeof g === "string") &&
		(value.ttl === null || typeof value.ttl === "number")
	);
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
	challenge: { challenge: string; scope: StoredApprovalScope },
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
): Promise<{ challenge: string; scope: StoredApprovalScope } | null> {
	const row = await adapter.consumeVerificationValue(
		identifier(binding.userId, binding.agentId),
	);
	if (!row) return null;
	try {
		const parsed: unknown = JSON.parse(row.value);
		return isRecord(parsed) &&
			typeof parsed.challenge === "string" &&
			isStoredScope(parsed.scope)
			? { challenge: parsed.challenge, scope: parsed.scope }
			: null;
	} catch {
		return null;
	}
}
