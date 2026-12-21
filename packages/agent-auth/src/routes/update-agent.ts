import { createAuthEndpoint } from "@entro-auth/core/api";
import { sessionMiddleware } from "entro-auth/api";
import * as z from "zod";
import { authorizeAgentAccess } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import type { ResolvedAgentAuthOptions } from "../types";

/**
 * POST /agent/update
 *
 * Update an agent's name and/or metadata. Auth: user session.
 */
export function updateAgent(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/update",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z.string(),
				name: z.string().optional(),
				metadata: z
					.record(
						z.string(),
						z.union([z.string(), z.number(), z.boolean(), z.null()]),
					)
					.optional(),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description: "Update an agent's name or metadata (§8).",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;

			const { agent_id: agentId, name, metadata } = ctx.body;

			// The agent's owner only (its user, or its host's): see authorization.ts.
			const agent = await authorizeAgentAccess(ctx.context.adapter, agentId, {
				kind: "user",
				userId: session.user.id,
			});

			const update: Record<string, unknown> = {
				updatedAt: new Date(),
			};

			if (name !== undefined) {
				update.name = name;
			}
			if (metadata !== undefined) {
				update.metadata = metadata;
			}

			await ctx.context.adapter.update({
				model: TABLE.agent,
				where: [{ field: "id", value: agentId }],
				update,
			});

			const updatedAt = new Date();

			emit(
				opts,
				{
					type: "agent.updated",
					actorId: session.user.id,
					agentId,
					metadata: { name, metadata },
				},
				ctx,
			);

			const resolvedMetadata = metadata ?? agent.metadata;
			const resolvedName = name ?? agent.name;

			return ctx.json({
				agent_id: agent.id,
				name: resolvedName,
				metadata: resolvedMetadata,
				updated_at: updatedAt,
			});
		},
	);
}
