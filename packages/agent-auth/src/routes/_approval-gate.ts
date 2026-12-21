import type { GenericEndpointContext } from "@entro-auth/core";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { Capability, ResolvedAgentAuthOptions } from "../types";
import type {
	AuthenticationResponseJSON,
	StoredPasskey,
} from "../utils/webauthn";
import {
	generateApprovalChallenge,
	verifyApprovalResponse,
} from "../utils/webauthn";
import type { ApprovalScope } from "../utils/webauthn-challenge";
import {
	approvalScope,
	approvalScopeDifference,
	consumeApprovalChallenge,
	storeApprovalChallenge,
} from "../utils/webauthn-challenge";

/** A refusal the route sends as a 403 with this body instead of going on. */
export interface GateReply {
	status: 403;
	body: Record<string, unknown>;
}

/**
 * The checks a signed-in user passes before an approval, a claim or a direct
 * grant takes effect, shared by `/agent/approve-capability` and
 * `/agent/grant-capability`: the fresh-session window, then proof of presence
 * (a WebAuthn assertion bound to exactly this request) when it is enabled and
 * the request needs it. A capability whose `approvalStrength` is `"webauthn"`
 * always needs it.
 *
 * Returns a reply to send (fresh session required, passkey not enrolled, or
 * the challenge to answer), or null when the request may take effect. Throws
 * when an answer is refused.
 */
export async function runApprovalGate(
	ctx: GenericEndpointContext,
	opts: ResolvedAgentAuthOptions,
	params: {
		userId: string;
		sessionCreatedAt: Date | string | undefined;
		agentId: string;
		capabilities: string[];
		requiresWebAuthn: boolean;
		scope: ApprovalScope;
		webauthnResponse: Record<string, unknown> | undefined;
	},
): Promise<GateReply | null> {
	const freshWindow =
		typeof opts.freshSessionWindow === "function"
			? await opts.freshSessionWindow({
					ctx,
					capabilities: params.capabilities,
				})
			: opts.freshSessionWindow;

	if (freshWindow > 0) {
		const sessionCreated = params.sessionCreatedAt
			? new Date(params.sessionCreatedAt).getTime()
			: 0;
		const age = (Date.now() - sessionCreated) / 1000;
		if (age > freshWindow) {
			return {
				status: 403,
				body: {
					error: "fresh_session_required",
					message:
						"A fresh authentication session is required for this operation. Please re-authenticate and try again.",
					max_age: freshWindow,
					session_age: Math.floor(age),
				},
			};
		}
	}

	if (!opts.proofOfPresence.enabled) return null;

	const capDefMap = new Map<string, Capability>(
		(opts.capabilities ?? []).map((c) => [c.name, c]),
	);
	const requiresWebAuthn =
		params.requiresWebAuthn ||
		params.capabilities.some(
			(capId) => capDefMap.get(capId)?.approvalStrength === "webauthn",
		);
	if (!requiresWebAuthn) return null;

	// What this request would do; the challenge is bound to it.
	const scope = approvalScope(params.scope);

	let passkeys: StoredPasskey[] = [];
	try {
		passkeys = await ctx.context.adapter.findMany<StoredPasskey>({
			model: "passkey",
			where: [{ field: "userId", value: params.userId }],
		});
	} catch {
		// passkey table doesn't exist (passkey plugin not installed)
	}

	if (passkeys.length === 0) {
		return {
			status: 403,
			body: {
				error: "webauthn_not_enrolled",
				message:
					"No passkeys registered. Register a passkey before approving capabilities that require proof of physical presence.",
			},
		};
	}

	const binding = { userId: params.userId, agentId: params.agentId };

	if (!params.webauthnResponse) {
		const { options } = await generateApprovalChallenge(
			opts.proofOfPresence,
			passkeys,
		);
		await storeApprovalChallenge(ctx.context.internalAdapter, binding, {
			challenge: options.challenge,
			scope,
		});
		return {
			status: 403,
			body: {
				error: "webauthn_required",
				message:
					"This approval requires proof of physical presence. Complete the WebAuthn challenge.",
				webauthn_options: options,
			},
		};
	}

	const issued = await consumeApprovalChallenge(
		ctx.context.internalAdapter,
		binding,
	);
	if (!issued) {
		throw agentError(
			"FORBIDDEN",
			ERR.WEBAUTHN_VERIFICATION_FAILED,
			"WebAuthn challenge expired or not found. Request a new challenge.",
		);
	}
	// The challenge is spent: an answer for another request needs a new one.
	const differences = approvalScopeDifference(issued.scope, scope);
	if (differences.length > 0) {
		throw agentError(
			"FORBIDDEN",
			ERR.WEBAUTHN_VERIFICATION_FAILED,
			`WebAuthn challenge was issued for a different approval: the answer differs in ${differences.join(", ")}. Send the same capabilities and ttl as the call that returned the challenge, or request a new challenge.`,
		);
	}

	const assertionResponse =
		params.webauthnResponse as unknown as AuthenticationResponseJSON;
	const matchingPasskey = passkeys.find(
		(pk) => pk.credentialID === assertionResponse.id,
	);
	if (!matchingPasskey) {
		throw agentError(
			"FORBIDDEN",
			ERR.WEBAUTHN_VERIFICATION_FAILED,
			"WebAuthn credential not recognized.",
		);
	}

	try {
		const verification = await verifyApprovalResponse(
			opts.proofOfPresence,
			assertionResponse,
			issued.challenge,
			matchingPasskey,
		);
		if (!verification.verified) {
			throw agentError(
				"FORBIDDEN",
				ERR.WEBAUTHN_VERIFICATION_FAILED,
				"WebAuthn verification failed.",
			);
		}
		await ctx.context.adapter.update({
			model: "passkey",
			where: [{ field: "id", value: matchingPasskey.id }],
			update: { counter: verification.authenticationInfo.newCounter },
		});
	} catch (error) {
		if (isAPIError(error)) throw error;
		throw agentError(
			"FORBIDDEN",
			ERR.WEBAUTHN_VERIFICATION_FAILED,
			"WebAuthn assertion verification failed.",
		);
	}
	return null;
}
