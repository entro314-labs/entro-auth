import { createAuthEndpoint } from "@entro-auth/core/api";
import { sessionMiddleware } from "entro-auth/api";
import { findUserAgents, ownedBy } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import type { ApprovalRequest, ResolvedAgentAuthOptions } from "../types";

export function cleanupAgents(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/cleanup",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Expire all overdue agents for the current user (§2.4). Returns the count of agents expired.",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;

			const now = new Date();

			const activeAgents = await findUserAgents(
				ctx.context.adapter,
				session.user.id,
				[{ field: "status", value: "active" }],
			);

			const expired = activeAgents.filter(
				(a) => a.expiresAt && new Date(a.expiresAt) <= now,
			);

			await Promise.all(
				expired.map((agent) =>
					ctx.context.adapter.update({
						model: TABLE.agent,
						where: [{ field: "id", value: agent.id }],
						update: { status: "expired", updatedAt: now },
					}),
				),
			);

			const pendingApprovals =
				await ctx.context.adapter.findMany<ApprovalRequest>({
					model: TABLE.approval,
					where: [
						...ownedBy(session.user.id),
						{ field: "status", value: "pending" },
					],
				});

			const expiredApprovals = pendingApprovals.filter(
				(r) => new Date(r.expiresAt) <= now,
			);

			await Promise.all(
				expiredApprovals.map((r) =>
					ctx.context.adapter.update({
						model: TABLE.approval,
						where: [{ field: "id", value: r.id }],
						update: { status: "expired", updatedAt: now },
					}),
				),
			);

			if (expired.length > 0) {
				emit(
					opts,
					{
						type: "agent.cleanup",
						actorId: session.user.id,
						metadata: {
							count: expired.length,
							agentIds: expired.map((a) => a.id),
							approvalsExpired: expiredApprovals.length,
						},
					},
					ctx,
				);
			}

			return ctx.json({
				expired: expired.length,
				approvals_expired: expiredApprovals.length,
			});
		},
	);
}
