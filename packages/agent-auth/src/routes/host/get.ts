import { createAuthEndpoint } from "@entro-auth/core/api";
import { sessionMiddleware } from "entro-auth/api";
import * as z from "zod";
import { authorizeUserHost } from "../../authorization";
import { parseCapabilityIds } from "../../utils/capabilities";
import { displayName } from "../_helpers";

export function getHost() {
	return createAuthEndpoint(
		"/host/get",
		{
			method: "GET",
			query: z.object({
				host_id: z.string(),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description: "Get a specific agent host by ID (§3).",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;
			const { host_id: hostId } = ctx.query;

			// The host's own user only: see authorization.ts.
			const host = await authorizeUserHost(
				ctx.context.adapter,
				hostId,
				session.user.id,
			);

			return ctx.json({
				id: host.id,
				name: displayName(host.name, host.id, "Device"),
				default_capabilities: parseCapabilityIds(host.defaultCapabilities),
				status: host.status,
				activated_at: host.activatedAt,
				expires_at: host.expiresAt,
				last_used_at: host.lastUsedAt,
				created_at: host.createdAt,
				updated_at: host.updatedAt,
			});
		},
	);
}
