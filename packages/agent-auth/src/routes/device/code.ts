import { createAuthEndpoint } from "@entro-auth/core/api";
import * as z from "zod";
import { authorizeAgentAccess } from "../../authorization";
import { DEFAULTS, TABLE } from "../../constants";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type {
	ApprovalRequest,
	HostSession,
	ResolvedAgentAuthOptions,
} from "../../types";
import { generateUserCode, hashToken } from "../../utils/approval";
import { resolveDeviceAuthPage } from "../_helpers";

/**
 * POST /agent/device/code (RFC 8628 §3.1–3.2).
 *
 * Issues a device code and user code for a pending agent.
 * Auth: Host JWT — the host must own the agent.
 *
 * Namespaced under `/agent/*` to avoid conflicting with Entro Auth's
 * core `device-authorization` plugin which owns `/device/code`.
 */
export function deviceCode(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/device/code",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z.string(),
			}),
			metadata: {
				openapi: {
					description:
						"Device Authorization Request (RFC 8628). Issues a device code for a pending agent.",
				},
			},
		},
		async (ctx) => {
			const hostSession = (ctx.context as Record<string, unknown>)
				.hostSession as HostSession | undefined;

			if (!hostSession) {
				throw agentError("UNAUTHORIZED", ERR.UNAUTHORIZED_SESSION);
			}

			// A host acts on its own agents only: see authorization.ts.
			const agent = await authorizeAgentAccess(
				ctx.context.adapter,
				ctx.body.agent_id,
				{ kind: "host", hostId: hostSession.host.id },
			);

			if (agent.status !== "pending") {
				if (agent.status === "active") {
					throw agentError(
						"BAD_REQUEST",
						ERR.INVALID_REQUEST,
						"Agent is already active. No approval needed.",
					);
				}
				if (agent.status === "revoked") {
					throw agentError("FORBIDDEN", ERR.AGENT_REVOKED);
				}
				if (agent.status === "rejected") {
					throw agentError("FORBIDDEN", ERR.AGENT_REJECTED);
				}
				if (agent.status === "expired") {
					throw agentError("FORBIDDEN", ERR.AGENT_EXPIRED);
				}
				throw agentError("BAD_REQUEST", ERR.INVALID_REQUEST);
			}

			const expiresIn = DEFAULTS.cibaExpiresIn;
			const interval = DEFAULTS.cibaInterval;
			const userCode = generateUserCode();
			const codeHash = await hashToken(userCode);
			const now = new Date();
			const expiresAt = new Date(now.getTime() + expiresIn * 1000);

			const approvalReq = await ctx.context.adapter.create<
				Record<string, unknown>,
				ApprovalRequest
			>({
				model: TABLE.approval,
				data: {
					method: "device_authorization",
					agentId: agent.id,
					hostId: agent.hostId,
					userId: agent.userId,
					capabilities: null,
					status: "pending",
					userCodeHash: codeHash,
					loginHint: null,
					bindingMessage: null,
					clientNotificationToken: null,
					clientNotificationEndpoint: null,
					deliveryMode: null,
					interval,
					lastPolledAt: null,
					expiresAt,
					createdAt: now,
					updatedAt: now,
				},
			});

			const origin = new URL(ctx.context.baseURL).origin;
			const pageBase = resolveDeviceAuthPage(opts, origin);

			return ctx.json({
				device_code: approvalReq.id,
				user_code: userCode,
				verification_uri: pageBase,
				verification_uri_complete: `${pageBase}?agent_id=${agent.id}&code=${userCode}`,
				expires_in: expiresIn,
				interval,
			});
		},
	);
}
