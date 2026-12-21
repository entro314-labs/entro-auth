import { createAuthEndpoint } from "@entro-auth/core/api";
import { sessionMiddleware } from "entro-auth/api";
import * as z from "zod";
import { DEFAULTS, TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { AgentHost, ResolvedAgentAuthOptions } from "../../types";
import { generateEnrollmentToken } from "../../utils/approval";
import type { JtiCacheStore } from "../../utils/jti-cache";
import type { JwksCacheStore } from "../../utils/jwks-cache";
import { isFetchableJwksUrl, JWKS_URL_RULE } from "../../utils/jwks-cache";
import {
	currentAudience,
	findHostByKey,
	hostKeyThumbprint,
	resolveDefaultHostCapabilities,
	validateCapabilitiesExist,
	validateCapabilityIds,
} from "../_helpers";
import { assertJwksServesKey, submittedHostKey } from "../_host-key-proof";

export function createHost(
	opts: ResolvedAgentAuthOptions,
	jtiCache: JtiCacheStore | undefined,
	jwksCache: JwksCacheStore,
) {
	return createAuthEndpoint(
		"/host/create",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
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
					.meta({
						description:
							"Host public key as JWK (Ed25519, or another algorithm the server's allowedKeyAlgorithms lists). Optional when jwks_url is provided or for enrollment flow.",
					}),
				proof: z.string().optional().meta({
					description:
						"Host key proof: a host-key-proof+jwt signed by the host key, carrying it in host_public_key, with nonce set to the signed-in user's id. Required to register a key unless requireHostKeyProof is off.",
				}),
				jwks_url: z.string().url().optional().meta({
					description:
						"JWKS URL for remote key discovery. If provided, public_key is optional.",
				}),
				default_capabilities: z.array(z.string()).optional().meta({
					description:
						"Default capabilities agents inherit. Reactivated agents reset to these.",
				}),
			}),
			use: [sessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Create or reactivate an agent host (§3.2). If an existing host holds the same key (same JWK thumbprint), that host is reactivated.",
				},
			},
		},
		async (ctx) => {
			const session = ctx.context.session;

			const {
				name: hostName,
				public_key: bodyPublicKey,
				proof,
				jwks_url: jwksUrl,
				default_capabilities: bodyCapIds,
			} = ctx.body;
			if (jwksUrl && !isFetchableJwksUrl(jwksUrl)) {
				throw agentError("BAD_REQUEST", ERR.INVALID_REQUEST, JWKS_URL_RULE);
			}
			// The key, proven to be held by the caller's device.
			const publicKey = await submittedHostKey(ctx, opts, jtiCache, {
				proof,
				publicKey: bodyPublicKey,
				nonce: session.user.id,
				// A JWKS URL is only accepted with proof that it serves the key.
				always: !!jwksUrl,
			});
			if (jwksUrl) {
				if (!publicKey) {
					throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
				}
				await assertJwksServesKey(
					jwksCache,
					jwksUrl,
					publicKey,
					`user:${session.user.id}`,
				);
			}
			const isEnrollmentFlow = !publicKey && !jwksUrl;

			const defaultCapabilityIds =
				bodyCapIds ??
				(await resolveDefaultHostCapabilities(opts, {
					ctx,
					mode: "delegated",
					userId: session.user.id,
					hostId: null,
					hostName: hostName ?? null,
				}));
			validateCapabilityIds(defaultCapabilityIds, opts);
			await validateCapabilitiesExist(
				defaultCapabilityIds,
				opts,
				ctx.context.logger,
			);

			const now = new Date();
			// The host's key thumbprint, computed here (never the client's `kid`).
			const kid = publicKey ? await hostKeyThumbprint(publicKey) : null;
			const expiresAt =
				!isEnrollmentFlow && opts.agentSessionTTL > 0
					? new Date(now.getTime() + opts.agentSessionTTL * 1000)
					: null;

			if (publicKey) {
				// A key another host holds is never linked here, owned or not: an
				// unowned host becomes the user's only through an approval.
				const existing = await findHostByKey(ctx.context.adapter, publicKey);
				if (existing && existing.userId !== session.user.id) {
					throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
				}
				if (existing && existing.status === "revoked") {
					throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
				}

				if (existing) {
					const reactivateUpdate: Record<string, unknown> = {
						defaultCapabilities: defaultCapabilityIds,
						publicKey: JSON.stringify(publicKey),
						jwksUrl: jwksUrl ?? null,
						audience: currentAudience(ctx),
						userId: session.user.id,
						status: "active",
						activatedAt: now,
						expiresAt,
						updatedAt: now,
					};
					if (hostName) {
						reactivateUpdate.name = hostName;
					}
					await ctx.context.adapter.update({
						model: TABLE.host,
						where: [{ field: "id", value: existing.id }],
						update: reactivateUpdate,
					});

					emit(
						opts,
						{
							type: "host.reactivated",
							actorId: session.user.id,
							hostId: existing.id,
							metadata: { defaultCapabilities: defaultCapabilityIds },
						},
						ctx,
					);

					return ctx.json({
						hostId: existing.id,
						default_capabilities: defaultCapabilityIds,
						status: "active",
					});
				}
			}

			let enrollmentTokenPlaintext: string | null = null;
			let enrollmentTokenHash: string | null = null;
			let enrollmentTokenExpiresAt: Date | null = null;

			if (isEnrollmentFlow) {
				const token = await generateEnrollmentToken();
				enrollmentTokenPlaintext = token.plaintext;
				enrollmentTokenHash = token.hash;
				enrollmentTokenExpiresAt = new Date(
					now.getTime() + DEFAULTS.enrollmentTokenTTL * 1000,
				);
			}

			const host = await ctx.context.adapter.create<
				Record<string, unknown>,
				AgentHost
			>({
				model: TABLE.host,
				data: {
					name: hostName ?? null,
					userId: session.user.id,
					defaultCapabilities: defaultCapabilityIds,
					publicKey: publicKey ? JSON.stringify(publicKey) : "",
					kid,
					jwksUrl: jwksUrl ?? null,
					audience: currentAudience(ctx),
					enrollmentTokenHash,
					enrollmentTokenExpiresAt,
					status: isEnrollmentFlow ? "pending_enrollment" : "active",
					activatedAt: isEnrollmentFlow ? null : now,
					expiresAt,
					lastUsedAt: null,
					createdAt: now,
					updatedAt: now,
				},
			});

			emit(
				opts,
				{
					type: "host.created",
					actorId: session.user.id,
					hostId: host.id,
					metadata: {
						defaultCapabilities: defaultCapabilityIds,
						status: isEnrollmentFlow ? "pending_enrollment" : "active",
					},
				},
				ctx,
			);

			if (isEnrollmentFlow) {
				return ctx.json({
					hostId: host.id,
					default_capabilities: defaultCapabilityIds,
					status: "pending_enrollment",
					enrollmentToken: enrollmentTokenPlaintext,
					enrollmentTokenExpiresAt,
				});
			}

			return ctx.json({
				hostId: host.id,
				default_capabilities: defaultCapabilityIds,
				status: "active",
			});
		},
	);
}
