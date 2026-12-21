import { createAuthEndpoint } from "@entro-auth/core/api";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { decodeJwt, decodeProtectedHeader } from "jose";
import * as z from "zod";
import { TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { ResolvedAgentAuthOptions } from "../../types";
import { parseStoredPublicKey, verifyJWT } from "../../utils/crypto";
import type { JtiCacheStore } from "../../utils/jti-cache";
import {
	findHostByIdOrKid,
	findHostByKey,
	hostKeyThumbprint,
} from "../_helpers";
import { submittedHostKey } from "../_host-key-proof";
import { checkRequestBinding } from "../_request-binding";

export function rotateHostKey(
	opts: ResolvedAgentAuthOptions,
	jtiCache?: JtiCacheStore,
) {
	return createAuthEndpoint(
		"/host/rotate-key",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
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

			// A host whose keys live at its JWKS URL rotates them there.
			if (host.jwksUrl) {
				throw agentError(
					"BAD_REQUEST",
					ERR.INVALID_REQUEST,
					"This host's keys come from its JWKS URL: publish the new key there instead.",
				);
			}
			const currentPubKey = parseStoredPublicKey(host.publicKey);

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

			// The JWT (signed by the current key) is bound to this request, body
			// included, and names the new key; the proof (signed by the new key)
			// names this JWT. A host JWT made for any other request cannot rotate
			// the key. Its jti was recorded by the middleware.
			await checkRequestBinding(ctx, payload);
			if (typeof payload.jti !== "string" || !payload.jti) {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}
			if (typeof payload.new_key_thumbprint !== "string") {
				throw agentError(
					"UNAUTHORIZED",
					ERR.REQUEST_BINDING_MISMATCH,
					"The host JWT must name the new key's JWK thumbprint in new_key_thumbprint.",
				);
			}

			const publicKey = await submittedHostKey(ctx, opts, jtiCache, {
				proof,
				publicKey: bodyPublicKey,
				nonce: payload.jti,
				always: true,
			});
			if (!publicKey) {
				throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
			}
			const newThumbprint = await hostKeyThumbprint(publicKey);
			if (newThumbprint !== payload.new_key_thumbprint) {
				throw agentError(
					"UNAUTHORIZED",
					ERR.REQUEST_BINDING_MISMATCH,
					"The new key is not the one the host JWT names.",
				);
			}
			const holder = await findHostByKey(ctx.context.adapter, publicKey);
			if (holder && holder.id !== host.id) {
				throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
			}

			// The host keeps its id; it is found by the new key's thumbprint
			// (kid), which the SDK sends as iss from now on.
			const previousKid = host.kid;
			await ctx.context.adapter.update({
				model: TABLE.host,
				where: [{ field: "id", value: host.id }],
				update: {
					publicKey: JSON.stringify(publicKey),
					kid: newThumbprint,
					updatedAt: new Date(),
				},
			});

			emit(
				opts,
				{
					type: "host.key_rotated",
					hostId: host.id,
					actorType: "system",
					metadata: { previousKid },
				},
				ctx,
			);

			return ctx.json({
				host_id: host.id,
				status: "active" as const,
			});
		},
	);
}
