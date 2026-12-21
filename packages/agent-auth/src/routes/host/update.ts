import { createAuthEndpoint } from "@entro-auth/core/api";
import { sessionMiddleware } from "entro-auth/api";
import * as z from "zod";
import { authorizeUserHost } from "../../authorization";
import { TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { AgentHost, ResolvedAgentAuthOptions } from "../../types";
import { parseCapabilityIds } from "../../utils/capabilities";
import type { JtiCacheStore } from "../../utils/jti-cache";
import type { JwksCacheStore } from "../../utils/jwks-cache";
import { isFetchableJwksUrl, JWKS_URL_RULE } from "../../utils/jwks-cache";
import {
	findHostByKey,
	hostKeyThumbprint,
	validateCapabilitiesExist,
	validateCapabilityIds,
} from "../_helpers";
import { assertJwksServesKey, submittedHostKey } from "../_host-key-proof";

export function updateHost(
	opts: ResolvedAgentAuthOptions,
	jtiCache: JtiCacheStore | undefined,
	jwksCache: JwksCacheStore,
) {
	return createAuthEndpoint(
		"/host/update",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				host_id: z.string().meta({ description: "ID of the host to update" }),
				name: z.string().optional().meta({
					description:
						"Human-readable name identifying the environment/device.",
				}),
				public_key: z
					.record(
						z.string(),
						z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
					)
					.optional()
					.meta({ description: "New static public key as JWK" }),
				proof: z.string().optional().meta({
					description:
						"Host key proof for the new key: a host-key-proof+jwt signed by it, carrying it in host_public_key, with nonce set to the signed-in user's id.",
				}),
				jwks_url: z
					.string()
					.url()
					.optional()
					.meta({ description: "New JWKS URL for remote key discovery" }),
				default_capabilities: z
					.array(z.string())
					.optional()
					.meta({ description: "Update default capabilities" }),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Update an agent host's name, public key, JWKS URL, or default capability IDs (§3).",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;
			const {
				host_id: hostId,
				name,
				public_key: bodyPublicKey,
				proof,
				jwks_url: jwksUrl,
				default_capabilities: defaultCapabilityIds,
			} = ctx.body;

			const host = await authorizeUserHost(
				ctx.context.adapter,
				hostId,
				session.user.id,
			);

			// The new key, proven to be held by the caller's device, and held by
			// no other host.
			const publicKey = await submittedHostKey(ctx, opts, jtiCache, {
				proof,
				publicKey: bodyPublicKey,
				nonce: session.user.id,
				// Replacing a key always needs a proof, whatever requireHostKeyProof.
				always: true,
			});
			if (publicKey) {
				const holder = await findHostByKey(ctx.context.adapter, publicKey);
				if (holder && holder.id !== host.id) {
					throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
				}
			}

			if (host.status === "revoked") {
				throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
			}

			const update: Record<string, unknown> = {
				updatedAt: new Date(),
			};

			if (name !== undefined) {
				update.name = name;
			}

			if (publicKey) {
				update.publicKey = JSON.stringify(publicKey);
				update.kid = await hostKeyThumbprint(publicKey);
			}

			if (jwksUrl !== undefined) {
				if (!isFetchableJwksUrl(jwksUrl)) {
					throw agentError("BAD_REQUEST", ERR.INVALID_REQUEST, JWKS_URL_RULE);
				}
				// Only with proof that the URL serves a key the caller holds.
				if (!publicKey) {
					throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
				}
				await assertJwksServesKey(
					jwksCache,
					jwksUrl,
					publicKey,
					`user:${session.user.id}`,
				);
				update.jwksUrl = jwksUrl;
			}

			if (defaultCapabilityIds !== undefined) {
				validateCapabilityIds(defaultCapabilityIds, opts);
				await validateCapabilitiesExist(
					defaultCapabilityIds,
					opts,
					ctx.context.logger,
				);
				update.defaultCapabilities = defaultCapabilityIds;
			}

			await ctx.context.adapter.update({
				model: TABLE.host,
				where: [{ field: "id", value: host.id }],
				update,
			});

			const updated = await ctx.context.adapter.findOne<AgentHost>({
				model: TABLE.host,
				where: [{ field: "id", value: host.id }],
			});

			emit(
				opts,
				{
					type: "host.updated",
					actorId: session.user.id,
					hostId: host.id,
					metadata: {
						name,
						defaultCapabilities: defaultCapabilityIds,
						jwksUrl,
					},
				},
				ctx,
			);

			return ctx.json({
				id: updated!.id,
				default_capabilities: parseCapabilityIds(updated!.defaultCapabilities),
				jwks_url: updated!.jwksUrl,
				status: updated!.status,
				updated_at: updated!.updatedAt,
			});
		},
	);
}
