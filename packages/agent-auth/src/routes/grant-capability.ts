import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError } from "@entro-auth/core/error";
import { sessionMiddleware } from "entro-auth/api";
import * as z from "zod";
import { authorizeUserAgent } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { AgentCapabilityGrant, ResolvedAgentAuthOptions } from "../types";
import { resolveGrantExpiresAt } from "../utils/grant-ttl";
import { runApprovalGate } from "./_approval-gate";
import {
	capabilityItemZ,
	normalizeCapabilities,
	validateCapabilitiesExist,
	validateCapabilityIds,
} from "./_helpers";

export function grantCapability(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/grant-capability",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z
					.string()
					.meta({ description: "Agent to grant capabilities to" }),
				capabilities: z.array(capabilityItemZ).min(1).meta({
					description:
						"Capability names (strings) or objects with constraints: { name, constraints? }",
				}),
				ttl: z.number().positive().optional().meta({
					description:
						"Grant TTL in seconds. Overrides the plugin-level resolveGrantTTL.",
				}),
				webauthn_response: z.record(z.string(), z.unknown()).optional().meta({
					description:
						"Answer to the WebAuthn challenge a previous call returned, when proof of presence is required.",
				}),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Grant additional capabilities to an agent (§4). Requires user session.",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;

			const {
				agent_id: agentId,
				capabilities: rawCapabilities,
				ttl: explicitTTL,
				webauthn_response: webauthnResponse,
			} = ctx.body;

			const { ids: capabilityIds, constraintsMap } =
				normalizeCapabilities(rawCapabilities);

			// The agent's owner only: see authorization.ts.
			const agent = await authorizeUserAgent(ctx, agentId, session.user.id);

			if (agent.status === "revoked") {
				throw agentError("FORBIDDEN", ERR.AGENT_REVOKED);
			}

			validateCapabilityIds(capabilityIds, opts);
			await validateCapabilitiesExist(capabilityIds, opts, ctx.context.logger);

			// Granting widens what the agent may do, as approving new grants does:
			// the same fresh-session and proof-of-presence gate.
			const gate = await runApprovalGate(ctx, opts, {
				userId: session.user.id,
				sessionCreatedAt: session.session?.createdAt,
				agentId,
				capabilities: capabilityIds,
				requiresWebAuthn: true,
				scope: {
					action: "grant",
					activatesAgent: false,
					grants: capabilityIds.map((id) => ({
						id: `capability:${id}:${JSON.stringify(constraintsMap.get(id) ?? null)}`,
						approve: true,
					})),
					ttl: explicitTTL ?? null,
				},
				webauthnResponse,
			});
			if (gate) {
				throw new APIError("FORBIDDEN", gate.body);
			}

			const existing = await ctx.context.adapter.findMany<AgentCapabilityGrant>(
				{
					model: TABLE.grant,
					where: [{ field: "agentId", value: agentId }],
				},
			);

			const now = new Date();
			const grantIds: string[] = [];
			const added: string[] = [];

			for (const capabilityId of capabilityIds) {
				const pendingGrant = existing.find(
					(g) => g.capability === capabilityId && g.status === "pending",
				);

				const expiresAt = await resolveGrantExpiresAt(
					opts,
					capabilityId,
					{
						agentId,
						hostId: agent.hostId,
						userId: agent.userId,
					},
					explicitTTL,
				);

				const constraints = constraintsMap.get(capabilityId) ?? null;

				if (pendingGrant) {
					const grantUpdate: Record<string, unknown> = {
						status: "active",
						grantedBy: session.user.id,
						expiresAt,
						updatedAt: now,
					};
					if (constraints !== null) {
						grantUpdate.constraints = constraints;
					}
					await ctx.context.adapter.update({
						model: TABLE.grant,
						where: [{ field: "id", value: pendingGrant.id }],
						update: grantUpdate,
					});
					grantIds.push(pendingGrant.id);
				} else {
					const alreadyActive = existing.find(
						(g) => g.capability === capabilityId && g.status === "active",
					);
					if (alreadyActive) continue;

					const grant = await ctx.context.adapter.create<
						Record<string, unknown>,
						AgentCapabilityGrant
					>({
						model: TABLE.grant,
						data: {
							agentId,
							capability: capabilityId,
							constraints,
							grantedBy: session.user.id,
							deniedBy: null,
							expiresAt,
							status: "active",
							reason: null,
							createdAt: now,
							updatedAt: now,
						},
					});
					grantIds.push(grant.id);
				}
				added.push(capabilityId);
			}

			emit(
				opts,
				{
					type: "capability.granted",
					actorId: session.user.id,
					agentId,
					metadata: { capabilities: added },
				},
				ctx,
			);

			return ctx.json({ agent_id: agentId, grant_ids: grantIds, added });
		},
	);
}
