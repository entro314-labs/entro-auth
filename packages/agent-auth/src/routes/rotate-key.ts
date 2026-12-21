import { createAuthEndpoint } from "@entro-auth/core/api";
import { calculateJwkThumbprint, decodeJwt } from "jose";
import * as z from "zod";
import { authorizeAgentAccess } from "../authorization";
import { TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { HostSession, ResolvedAgentAuthOptions } from "../types";
import { validatePublicKey } from "./_helpers";

/**
 * POST /agent/rotate-key (§6.8)
 *
 * Replaces an agent's public key. The old key stops working immediately.
 * Auth: Host JWT — the server MUST verify the agent is registered under this host.
 */
export function rotateKey(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/agent/rotate-key",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				agent_id: z.string().min(1),
				public_key: z.record(z.string(), z.unknown()),
			}),
			metadata: {
				openapi: {
					description: "Rotate an agent's public key via host JWT (§6.8).",
				},
			},
		},
		async (ctx) => {
			const hostSession = (ctx.context as { hostSession?: HostSession })
				.hostSession;

			if (!hostSession) {
				throw agentError("UNAUTHORIZED", ERR.UNAUTHORIZED_SESSION);
			}

			const { agent_id: agentId, public_key: publicKey } = ctx.body;

			await validatePublicKey(publicKey, opts.allowedKeyAlgorithms);

			// The host JWT (verified by the middleware, and bound to this
			// endpoint) names the new key, so one made for another request or
			// another key cannot install this one.
			const bearer =
				ctx.headers?.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
			const claims = decodeJwt(bearer);
			if (
				claims.new_key_thumbprint !== (await calculateJwkThumbprint(publicKey))
			) {
				throw agentError(
					"UNAUTHORIZED",
					ERR.REQUEST_BINDING_MISMATCH,
					"The host JWT must name the new key's JWK thumbprint in new_key_thumbprint.",
				);
			}

			// A host acts on its own agents only: see authorization.ts.
			const agent = await authorizeAgentAccess(ctx.context.adapter, agentId, {
				kind: "host",
				hostId: hostSession.host.id,
			});

			if (agent.status !== "active") {
				throw agentError(
					"FORBIDDEN",
					agent.status === "revoked" ? ERR.AGENT_REVOKED : ERR.AGENT_PENDING,
				);
			}

			const kid = typeof publicKey.kid === "string" ? publicKey.kid : null;

			await ctx.context.adapter.update({
				model: TABLE.agent,
				where: [{ field: "id", value: agentId }],
				update: {
					publicKey: JSON.stringify(publicKey),
					kid,
					updatedAt: new Date(),
				},
			});

			emit(
				opts,
				{
					type: "agent.key_rotated",
					agentId,
					actorType: "system",
					actorId: hostSession.host.userId ?? undefined,
					hostId: hostSession.host.id,
				},
				ctx,
			);

			return ctx.json({
				agent_id: agentId,
				status: "active" as const,
			});
		},
	);
}
