import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError } from "@entro-auth/core/error";
import { sessionMiddleware } from "entro-auth/api";

import * as z from "zod";
import { authorizeApproval } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type {
	AgentCapabilityGrant,
	AgentHost,
	ResolvedAgentAuthOptions,
} from "../types";
import { findBlockedCapabilities } from "../utils/capabilities";
import { constraintsCover } from "../utils/constraints";
import { resolveGrantExpiresAt } from "../utils/grant-ttl";
import { runApprovalGate } from "./_approval-gate";
import {
	activatePendingAgent,
	deliverApprovalNotifications,
	formatGrantsResponse,
	resolvePendingApprovalRequests,
} from "./_helpers";

/**
 * POST /agent/approve-capability
 *
 * Unified user-facing approval endpoint for both device authorization
 * and CIBA flows. Optionally requires a fresh session.
 *
 * Accepts `agent_id` directly, or `approval_id` to resolve via an
 * approval request record (for CIBA flows where the UI shows the
 * approval request ID).
 */
export function approveCapability(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/approve-capability",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z.string().optional(),
				approval_id: z.string().optional(),
				user_code: z.string().optional(),
				action: z.enum(["approve", "deny"]),
				capabilities: z.array(z.string()).optional(),
				ttl: z.number().positive().optional(),
				reason: z.string().optional(),
				webauthn_response: z.record(z.string(), z.unknown()).optional(),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Approve or deny a pending agent registration or capability request.",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;

			const {
				agent_id: directAgentId,
				approval_id: approvalId,
				user_code: userCode,
				action,
				capabilities: userCapIds,
				ttl: explicitTTL,
				reason: denyReason,
				webauthn_response: webauthnResponse,
			} = ctx.body;

			// Who may answer this request, and how they proved it: see
			// authorization.ts. Nothing below takes effect without it.
			const {
				agent,
				claim: isClaim,
				request,
			} = await authorizeApproval(ctx, {
				userId: session.user.id,
				action,
				approvalId,
				agentId: directAgentId,
				userCode,
			});
			const agentId = agent.id;
			const now = new Date();

			const allGrants =
				await ctx.context.adapter.findMany<AgentCapabilityGrant>({
					model: TABLE.grant,
					where: [{ field: "agentId", value: agentId }],
				});

			// ── Claim: autonomous agent ownership transfer ──
			if (isClaim) {
				const now = new Date();

				if (action === "deny") {
					const resolved = await resolvePendingApprovalRequests(
						ctx.context.adapter,
						{
							agentId,
							status: "denied",
						},
					);
					void deliverApprovalNotifications(resolved, {
						agent_id: agentId,
						status: "denied",
						error: "access_denied",
						message: denyReason ?? "User denied the claim request.",
					});
					emit(
						opts,
						{
							type: "capability.denied",
							actorId: session.user.id,
							agentId,
							metadata: { claim: true },
						},
						ctx,
					);
					return ctx.json({ status: "denied", agentId });
				}

				// Claiming links an agent nobody owned to this user, like a host's
				// first approval: it passes the same gate first.
				const claimGate = await runApprovalGate(ctx, opts, {
					userId: session.user.id,
					sessionCreatedAt: session.session?.createdAt,
					agentId,
					capabilities: allGrants
						.filter((g) => g.status === "active")
						.map((g) => g.capability),
					requiresWebAuthn: true,
					scope: {
						action: "claim",
						activatesAgent: false,
						grants: allGrants
							.filter((g) => g.status === "active")
							.map((g) => ({ id: g.id, approve: true })),
						ttl: explicitTTL ?? null,
					},
					webauthnResponse,
				});
				if (claimGate) {
					throw new APIError("FORBIDDEN", claimGate.body);
				}

				await ctx.context.adapter.update({
					model: TABLE.agent,
					where: [{ field: "id", value: agentId }],
					update: {
						status: "claimed",
						userId: session.user.id,
						updatedAt: now,
					},
				});

				const targetHost = await ctx.context.adapter.findOne<AgentHost>({
					model: TABLE.host,
					where: [{ field: "id", value: agent.hostId }],
				});

				if (targetHost && !targetHost.userId) {
					await ctx.context.adapter.update({
						model: TABLE.host,
						where: [{ field: "id", value: targetHost.id }],
						update: {
							userId: session.user.id,
							updatedAt: now,
						},
					});

					await opts.onHostClaimed?.({
						ctx,
						hostId: targetHost.id,
						userId: session.user.id,
						previousUserId: null,
					});

					emit(
						opts,
						{
							type: "host.claimed",
							actorId: session.user.id,
							hostId: targetHost.id,
							metadata: { previousUserId: null, viaClaim: true },
						},
						ctx,
					);
				}

				const activeCaps = allGrants
					.filter((g) => g.status === "active")
					.map((g) => g.capability);

				await opts.onAutonomousAgentClaimed?.({
					ctx,
					agentId,
					hostId: agent.hostId,
					userId: session.user.id,
					agentName: agent.name,
					capabilities: activeCaps,
				});

				const resolved = await resolvePendingApprovalRequests(
					ctx.context.adapter,
					{
						agentId,
						status: "approved",
					},
				);
				void deliverApprovalNotifications(resolved, {
					agent_id: agentId,
					status: "approved",
				});

				emit(
					opts,
					{
						type: "agent.claimed",
						actorId: session.user.id,
						agentId,
						hostId: agent.hostId,
						metadata: { capabilities: activeCaps },
					},
					ctx,
				);

				return ctx.json({
					status: "approved",
					agentId,
					claimed: true,
					agent_capability_grants: formatGrantsResponse(
						allGrants,
						opts.capabilities,
					),
				});
			}

			// An approval acts only on the capabilities its request named, when it
			// names any; other pending grants are left as they are.
			const requested = request?.capabilities
				? new Set(request.capabilities.split(" ").filter(Boolean))
				: null;
			const pendingGrants = allGrants.filter(
				(g) =>
					g.status === "pending" && (!requested || requested.has(g.capability)),
			);

			const agentIsPending = agent.status === "pending";

			if (pendingGrants.length === 0 && !agentIsPending) {
				throw agentError(
					"PRECONDITION_FAILED",
					ERR.CAPABILITY_REQUEST_ALREADY_RESOLVED,
				);
			}

			if (action === "deny") {
				for (const grant of pendingGrants) {
					await ctx.context.adapter.update({
						model: TABLE.grant,
						where: [{ field: "id", value: grant.id }],
						update: { status: "denied", updatedAt: now },
					});
				}

				const agentUpdate: Record<string, unknown> = { updatedAt: now };
				// A denial never changes who owns the agent.
				if (agentIsPending) {
					agentUpdate.status = "rejected";
				}
				if (denyReason) {
					const existing = agent.metadata ?? {};
					agentUpdate.metadata = { ...existing, denyReason };
				}
				if (Object.keys(agentUpdate).length > 1) {
					await ctx.context.adapter.update({
						model: TABLE.agent,
						where: [{ field: "id", value: agentId }],
						update: agentUpdate,
					});
				}

				const errorDescription = denyReason
					? `User denied the authorization request: ${denyReason}`
					: "User denied the authorization request.";

				const resolved = await resolvePendingApprovalRequests(
					ctx.context.adapter,
					{
						agentId,
						status: "denied",
					},
				);

				void deliverApprovalNotifications(resolved, {
					agent_id: agentId,
					status: "denied",
					error: "access_denied",
					message: errorDescription,
				});

				emit(
					opts,
					{
						type: "capability.denied",
						actorId: session.user.id,
						agentId,
						metadata: {
							capabilities: pendingGrants.map((g) => g.capability),
							...(denyReason ? { reason: denyReason } : {}),
						},
					},
					ctx,
				);

				return ctx.json({ status: "denied" });
			}

			// Approve
			const approvedCapIds = userCapIds
				? new Set(userCapIds.filter((c) => !requested || requested.has(c)))
				: new Set(pendingGrants.map((g) => g.capability));

			const capabilities = [...approvedCapIds];

			// Context-aware approval strength:
			//   host pending  → webauthn  (first-time host approval)
			//   agent active + new grants → webauthn  (new scope request)
			//   agent pending + host active → session  (agent creation under trusted host)
			let requiresWebAuthn = false;
			if (agentIsPending && agent.hostId) {
				const host = await ctx.context.adapter.findOne<AgentHost>({
					model: TABLE.host,
					where: [{ field: "id", value: agent.hostId }],
				});
				requiresWebAuthn = !host || host.status === "pending";
			} else if (!agentIsPending && pendingGrants.length > 0) {
				requiresWebAuthn = true;
			}

			const gate = await runApprovalGate(ctx, opts, {
				userId: session.user.id,
				sessionCreatedAt: session.session?.createdAt,
				agentId,
				capabilities,
				requiresWebAuthn,
				scope: {
					action: "approve",
					activatesAgent: agentIsPending,
					grants: pendingGrants.map((grant) => ({
						id: grant.id,
						approve: approvedCapIds.has(grant.capability),
					})),
					ttl: explicitTTL ?? null,
				},
				webauthnResponse,
			});
			if (gate) {
				throw new APIError("FORBIDDEN", gate.body);
			}

			if (opts.blockedCapabilities.length > 0) {
				const blocked = findBlockedCapabilities(
					[...approvedCapIds],
					opts.blockedCapabilities,
				);
				if (blocked.length > 0) {
					throw agentError(
						"BAD_REQUEST",
						ERR.CAPABILITY_BLOCKED,
						`Blocked capabilities: ${blocked.join(", ")}`,
					);
				}
			}

			const activeGrantsByCapability = new Map<
				string,
				AgentCapabilityGrant[]
			>();
			for (const g of allGrants) {
				if (g.status !== "active") continue;
				const list = activeGrantsByCapability.get(g.capability) ?? [];
				list.push(g);
				activeGrantsByCapability.set(g.capability, list);
			}
			const added: string[] = [];

			for (const grant of pendingGrants) {
				if (approvedCapIds.has(grant.capability)) {
					const existingActive =
						activeGrantsByCapability.get(grant.capability) ?? [];
					const alreadyCovered = existingActive.some((ag) =>
						constraintsCover(ag.constraints, grant.constraints),
					);
					if (alreadyCovered) {
						await ctx.context.adapter.delete({
							model: TABLE.grant,
							where: [{ field: "id", value: grant.id }],
						});
					} else {
						const expiresAt = await resolveGrantExpiresAt(
							opts,
							grant.capability,
							{
								agentId,
								hostId: agent.hostId,
								userId: agent.userId,
							},
							explicitTTL,
						);
						await ctx.context.adapter.update({
							model: TABLE.grant,
							where: [{ field: "id", value: grant.id }],
							update: {
								status: "active",
								expiresAt,
								grantedBy: session.user.id,
								updatedAt: now,
							},
						});
						const list = activeGrantsByCapability.get(grant.capability) ?? [];
						list.push(grant as AgentCapabilityGrant);
						activeGrantsByCapability.set(grant.capability, list);
						added.push(grant.capability);
					}
				} else {
					await ctx.context.adapter.update({
						model: TABLE.grant,
						where: [{ field: "id", value: grant.id }],
						update: { status: "denied", updatedAt: now },
					});
				}
			}

			const resolved = await resolvePendingApprovalRequests(
				ctx.context.adapter,
				{
					agentId,
					status: added.length > 0 || agentIsPending ? "approved" : "denied",
				},
			);

			void deliverApprovalNotifications(resolved, {
				agent_id: agentId,
				status: "approved",
			});

			await activatePendingAgent(ctx.context.adapter, opts, ctx, {
				agentId,
				userId: session.user.id,
				agent,
			});

			emit(
				opts,
				{
					type: "capability.approved",
					actorId: session.user.id,
					agentId,
					metadata: {
						capabilities: added,
					},
				},
				ctx,
			);

			return ctx.json({
				status: "approved",
				agentId,
				added,
			});
		},
	);
}
