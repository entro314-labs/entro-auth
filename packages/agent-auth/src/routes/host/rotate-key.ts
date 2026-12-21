import { createAuthEndpoint } from "@entro-auth/core/api";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { decodeJwt, decodeProtectedHeader } from "jose";
import * as z from "zod";
import { CLOCK_SKEW_TOLERANCE_SEC, TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { Agent, AgentJWK, ResolvedAgentAuthOptions } from "../../types";
import { parseStoredPublicKey, verifyJWT } from "../../utils/crypto";
import type { JtiCacheStore } from "../../utils/jti-cache";
import type { JwksCacheStore } from "../../utils/jwks-cache";
import { createMemoryJwksCache } from "../../utils/jwks-cache";
import {
	findHostByIdOrKid,
	findHostByKey,
	hostKeyThumbprint,
} from "../_helpers";
import { submittedHostKey } from "../_host-key-proof";

export function rotateHostKey(
	opts: ResolvedAgentAuthOptions,
	jtiCache?: JtiCacheStore,
	jwksCache?: JwksCacheStore,
) {
	const cache = jwksCache ?? createMemoryJwksCache();
	return createAuthEndpoint(
		"/host/rotate-key",
		{
			method: "POST",
			body: z.object({
				public_key: z
					.record(
						z.string(),
						z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
					)
					.optional()
					.meta({ description: "New public key as JWK" }),
				proof: z.string().optional().meta({
					description:
						"Host key proof for the new key: a host-key-proof+jwt signed by it, carrying it in host_public_key, with nonce set to the JWK thumbprint of the current key.",
				}),
			}),
			metadata: {
				openapi: {
					description:
						"Rotate a host's public key via host JWT (§6.8). Old key stops working immediately.",
				},
			},
		},
		async (ctx) => {
			const { public_key: bodyPublicKey, proof } = ctx.body;

			const authHeader = ctx.headers?.get("authorization");
			const bearer = authHeader?.replace(/^Bearer\s+/i, "");
			if (!bearer || bearer === authHeader) {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			let hostId: string;
			try {
				const decoded = decodeJwt(bearer);
				const hdr = decodeProtectedHeader(bearer);
				// §4.2: Host JWTs MUST have typ: "host+jwt"
				if (hdr.typ !== "host+jwt") {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}
				// §4.2: iss = JWK thumbprint is the host identifier
				if (typeof decoded.iss !== "string") {
					throw new Error("Missing iss");
				}
				hostId = decoded.iss;
			} catch (e) {
				if (isAPIError(e)) throw e;
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			// By id, or by the thumbprint of the host's stored key (what the SDK
			// sends), as every other host JWT is resolved.
			const host = await findHostByIdOrKid(ctx.context.adapter, hostId);

			if (!host) {
				throw agentError("NOT_FOUND", ERR.HOST_NOT_FOUND);
			}

			if (host.status === "revoked") {
				throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
			}

			if (!host.publicKey && !host.jwksUrl) {
				throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
			}

			let currentPubKey: AgentJWK;
			if (host.jwksUrl) {
				const header = await decodeProtectedHeader(bearer);
				if (!header.kid) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}
				const key = await cache.getKeyByKid(host.jwksUrl, header.kid);
				if (!key) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_PUBLIC_KEY);
				}
				currentPubKey = key as AgentJWK;
			} else {
				currentPubKey = parseStoredPublicKey(host.publicKey);
			}

			const payload = await verifyJWT({
				jwt: bearer,
				publicKey: currentPubKey,
				maxAge: opts.jwtMaxAge,
				allowedAlgorithms: opts.allowedKeyAlgorithms,
			});

			// §4.2: iss identifies the host
			if (!payload || (payload.iss !== host.id && payload.iss !== host.kid)) {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			if (!opts.dangerouslySkipJtiCheck) {
				if (!payload.jti) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}
				const jtiKey = `host:${host.id}:${payload.jti}`;
				if (jtiCache && (await jtiCache.has(jtiKey))) {
					throw agentError("UNAUTHORIZED", ERR.JWT_REPLAY);
				}
				if (jtiCache) {
					await jtiCache.add(jtiKey, opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC);
				}
			}

			// The new key, proven to be held by this host's device, and held by no
			// other host: its thumbprint becomes this host's id.
			const publicKey = await submittedHostKey(ctx, opts, jtiCache, {
				proof,
				publicKey: bodyPublicKey,
				nonce: await hostKeyThumbprint(currentPubKey),
			});
			if (!publicKey) {
				throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
			}
			const holder = await findHostByKey(ctx.context.adapter, publicKey);
			if (holder && holder.id !== host.id) {
				throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
			}

			// §8.7: Host ID is derived from JWK thumbprint — must update on rotation
			const newThumbprint = await hostKeyThumbprint(publicKey);
			const kid = newThumbprint;
			const oldHostId = host.id;
			const newHostId = newThumbprint;

			await ctx.context.adapter.update({
				model: TABLE.host,
				where: [{ field: "id", value: oldHostId }],
				update: {
					id: newHostId,
					publicKey: JSON.stringify(publicKey),
					kid,
					updatedAt: new Date(),
				},
			});

			// Cascade hostId change to all agents under this host
			if (newHostId !== oldHostId) {
				const agents = await ctx.context.adapter.findMany<Agent>({
					model: TABLE.agent,
					where: [{ field: "hostId", value: oldHostId }],
				});
				for (const agent of agents) {
					await ctx.context.adapter.update({
						model: TABLE.agent,
						where: [{ field: "id", value: agent.id }],
						update: { hostId: newHostId },
					});
				}
			}

			emit(
				opts,
				{
					type: "host.key_rotated",
					hostId: newHostId,
					actorType: "system",
					metadata: { previousHostId: oldHostId },
				},
				ctx,
			);

			return ctx.json({
				host_id: newHostId,
				status: "active" as const,
			});
		},
	);
}
