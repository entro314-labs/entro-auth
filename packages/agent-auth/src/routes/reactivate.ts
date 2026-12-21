import { createAuthEndpoint } from "@entro-auth/core/api";
import * as z from "zod";
import { authorizeAgentAccess } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type {
	AgentCapabilityGrant,
	AgentHost,
	HostSession,
	ResolvedAgentAuthOptions,
} from "../types";
import { parseCapabilityIds } from "../utils/capabilities";
import {
	buildApprovalInfo,
	createGrantRows,
	formatGrantsResponse,
} from "./_helpers";

/**
 * POST /agent/reactivate (§6.6).
 *
 * Reactivates an expired agent. Auth: Host JWT.
 * Capabilities decay to host defaults; escalated capabilities are lost.
 */
export function reactivateAgent(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/reactivate",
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
						"Reactivate an expired agent (§6.6). Capabilities decay to host defaults.",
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

			// §5.6: active → return current status (no-op), same shape as §5.5
			if (agent.status === "active") {
				const grants = await ctx.context.adapter.findMany<AgentCapabilityGrant>(
					{
						model: TABLE.grant,
						where: [{ field: "agentId", value: agent.id }],
					},
				);
				return ctx.json({
					agent_id: agent.id,
					host_id: agent.hostId,
					name: agent.name,
					status: "active" as const,
					mode: agent.mode,
					agent_capability_grants: formatGrantsResponse(
						grants,
						opts.capabilities,
					),
					user_id: agent.userId ?? null,
					activated_at: agent.activatedAt
						? new Date(agent.activatedAt).toISOString()
						: null,
					created_at: agent.createdAt
						? new Date(agent.createdAt).toISOString()
						: null,
					last_used_at: agent.lastUsedAt
						? new Date(agent.lastUsedAt).toISOString()
						: null,
					expires_at: agent.expiresAt
						? new Date(agent.expiresAt).toISOString()
						: null,
				});
			}
			if (agent.status === "revoked") {
				throw agentError("FORBIDDEN", ERR.AGENT_REVOKED);
			}
			if (agent.status === "rejected") {
				throw agentError("FORBIDDEN", ERR.AGENT_REJECTED);
			}
			if (agent.status === "claimed") {
				throw agentError("FORBIDDEN", ERR.AGENT_CLAIMED);
			}
			if (agent.status === "pending") {
				throw agentError("FORBIDDEN", ERR.AGENT_PENDING);
			}

			// Absolute lifetime check (§2.4)
			if (opts.absoluteLifetime > 0 && agent.createdAt) {
				const absoluteExpiry =
					new Date(agent.createdAt).getTime() + opts.absoluteLifetime * 1000;
				if (Date.now() >= absoluteExpiry) {
					const revokedAt = new Date();
					await Promise.all([
						ctx.context.adapter.update({
							model: TABLE.agent,
							where: [{ field: "id", value: agent.id }],
							update: {
								status: "revoked",
								publicKey: "",
								kid: null,
								updatedAt: revokedAt,
							},
						}),
						ctx.context.adapter.update({
							model: TABLE.grant,
							where: [{ field: "agentId", value: agent.id }],
							update: { status: "revoked", updatedAt: revokedAt },
						}),
					]);
					throw agentError("FORBIDDEN", ERR.ABSOLUTE_LIFETIME_EXCEEDED);
				}
			}

			// Resolve host defaults
			const host = await ctx.context.adapter.findOne<AgentHost>({
				model: TABLE.host,
				where: [{ field: "id", value: agent.hostId }],
			});

			if (!host || host.status === "revoked") {
				throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
			}

			const baseCapabilityIds = parseCapabilityIds(host.defaultCapabilities);

			const now = new Date();
			const isHostLinked = !!host.userId;
			const needsApproval = !isHostLinked && baseCapabilityIds.length > 0;

			// Revoke all existing grants and re-grant host defaults
			await createGrantRows(
				ctx.context.adapter,
				agent.id,
				baseCapabilityIds,
				agent.userId,
				{
					clearExisting: true,
					status: needsApproval ? "pending" : "active",
				},
				needsApproval
					? undefined
					: {
							pluginOpts: opts,
							hostId: agent.hostId,
							userId: agent.userId,
						},
			);

			const newStatus = needsApproval ? "pending" : "active";
			const expiresAt =
				!needsApproval && opts.agentSessionTTL > 0
					? new Date(now.getTime() + opts.agentSessionTTL * 1000)
					: null;

			await ctx.context.adapter.update({
				model: TABLE.agent,
				where: [{ field: "id", value: agent.id }],
				update: {
					status: newStatus,
					activatedAt: needsApproval ? null : now,
					expiresAt,
					lastUsedAt: needsApproval ? null : now,
					updatedAt: now,
				},
			});

			const grants = await ctx.context.adapter.findMany<AgentCapabilityGrant>({
				model: TABLE.grant,
				where: [{ field: "agentId", value: agent.id }],
			});

			emit(
				opts,
				{
					type: "agent.reactivated",
					actorType: "agent",
					agentId: agent.id,
					hostId: agent.hostId ?? undefined,
					metadata: {
						capabilities: grants
							.filter((g) => g.status === "active")
							.map((g) => g.capability),
					},
				},
				ctx,
			);

			// §5.6: response returns same fields as status (§5.5)
			const response: Record<string, unknown> = {
				agent_id: agent.id,
				host_id: agent.hostId,
				name: agent.name,
				status: newStatus,
				mode: agent.mode,
				agent_capability_grants: formatGrantsResponse(
					grants,
					opts.capabilities,
				),
				user_id: agent.userId ?? null,
				activated_at: needsApproval ? null : now.toISOString(),
				created_at: agent.createdAt
					? new Date(agent.createdAt).toISOString()
					: null,
				last_used_at: needsApproval ? null : now.toISOString(),
				expires_at: expiresAt ? expiresAt.toISOString() : null,
			};

			if (needsApproval) {
				const origin = new URL(ctx.context.baseURL).origin;
				response.approval = await buildApprovalInfo(
					opts,
					ctx.context.adapter,
					ctx.context.internalAdapter,
					{
						origin,
						agentId: agent.id,
						userId: agent.userId,
						agentName: agent.name,
						hostId: agent.hostId,
						capabilities: baseCapabilityIds,
					},
				);
			}

			return ctx.json(response);
		},
	);
}
