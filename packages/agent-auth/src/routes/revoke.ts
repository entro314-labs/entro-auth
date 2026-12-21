import { createAuthEndpoint } from "@entro-auth/core/api";
import { getSessionFromCtx } from "entro-auth/api";
import * as z from "zod";
import { authorizeAgentAccess } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type {
	AgentCapabilityGrant,
	AgentSession,
	HostSession,
	ResolvedAgentAuthOptions,
} from "../types";

/**
 * POST /agent/revoke
 *
 * Revoke an agent. Accepts any of:
 * - Agent JWT: the agent revokes itself (body optional)
 * - Host JWT: the host proves ownership via `agent.hostId`
 * - User session: the user proves ownership via `agent.userId`
 */
export function revokeAgent(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/revoke",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z.string().optional(),
			}),
			metadata: {
				openapi: {
					description:
						"Revoke an agent via agent JWT, host JWT, or user session (§6.6).",
				},
			},
		},
		async (ctx) => {
			const agentSession = (ctx.context as Record<string, unknown>)
				.agentSession as AgentSession | undefined;
			const hostSession = (ctx.context as Record<string, unknown>)
				.hostSession as HostSession | undefined;
			const userSession = await getSessionFromCtx(ctx);

			if (!agentSession && !hostSession && !userSession) {
				throw agentError("UNAUTHORIZED", ERR.UNAUTHORIZED_SESSION);
			}

			const agentId = ctx.body.agent_id ?? agentSession?.agent.id;

			if (!agentId) {
				throw agentError("BAD_REQUEST", ERR.INVALID_REQUEST);
			}

			// See authorization.ts: 404 for an agent the caller may not act on.
			const agent = await authorizeAgentAccess(
				ctx.context.adapter,
				agentId,
				agentSession
					? { kind: "agent", agentId: agentSession.agent.id }
					: hostSession
						? { kind: "host", hostId: hostSession.host.id }
						: { kind: "user", userId: userSession!.user.id },
			);

			const now = new Date();
			await ctx.context.adapter.update({
				model: TABLE.agent,
				where: [{ field: "id", value: agentId }],
				update: {
					status: "revoked",
					publicKey: "",
					kid: null,
					updatedAt: now,
				},
			});

			const grants = await ctx.context.adapter.findMany<AgentCapabilityGrant>({
				model: TABLE.grant,
				where: [{ field: "agentId", value: agentId }],
			});
			for (const grant of grants) {
				await ctx.context.adapter.update({
					model: TABLE.grant,
					where: [{ field: "id", value: grant.id }],
					update: { status: "revoked", updatedAt: now },
				});
			}

			emit(
				opts,
				{
					type: "agent.revoked",
					actorId:
						agentSession?.user.id ??
						userSession?.user.id ??
						hostSession?.host.userId ??
						undefined,
					agentId: agent.id,
					hostId: agent.hostId,
				},
				ctx,
			);

			return ctx.json({
				agent_id: agent.id,
				status: "revoked",
			});
		},
	);
}
