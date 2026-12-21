import { createAuthEndpoint } from "@entro-auth/core/api";
import { decodeJwt, decodeProtectedHeader } from "jose";
import * as z from "zod";
import { CLOCK_SKEW_TOLERANCE_SEC, TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type {
	Agent,
	AgentCapabilityGrant,
	AgentHost,
	AgentJWK,
	ResolvedAgentAuthOptions,
} from "../types";
import { parseStoredPublicKey, verifyJWT } from "../utils/crypto";
import type { JtiCacheStore } from "../utils/jti-cache";
import type { JwksCacheStore } from "../utils/jwks-cache";
import { createMemoryJwksCache } from "../utils/jwks-cache";
import { DISPLAY_LIMITS, sanitizeDisplayText } from "../utils/sanitize";
import {
	buildApprovalInfo,
	findHostByIdOrKid,
	findHostByKey,
	hostKeyThumbprint,
	formatGrantsResponse,
	isDynamicHostAllowed,
	validatePublicKey,
	verifyAudience,
} from "./_helpers";
import { checkRequestBinding } from "./_request-binding";

/**
 * POST /agent/claim
 *
 * Initiate a claim on an autonomous agent. Authenticates the calling
 * host via its host JWT inline (not via the global middleware) so that
 * brand-new SDK instances whose host has never been registered can
 * dynamically create a host record — matching the /agent/register flow.
 *
 * Creates an approval request for the target autonomous agent.
 * When the user approves, `approve-capability` transfers ownership
 * of the agent and its host to the approving user.
 */
export function claimAgent(
	opts: ResolvedAgentAuthOptions,
	jtiCache?: JtiCacheStore,
	jwksCache?: JwksCacheStore,
) {
	const cache = jwksCache ?? createMemoryJwksCache();

	return createAuthEndpoint(
		"/agent/claim",
		{
			method: "POST",
			body: z.object({
				agent_id: z.string().meta({
					description: "ID of the autonomous agent to claim.",
				}),
				preferred_method: z.string().optional(),
				login_hint: z.string().optional(),
				binding_message: z.string().optional(),
			}),
			metadata: {
				openapi: {
					description:
						"Initiate a claim on an autonomous agent. Triggers an approval flow. When approved, the autonomous agent is claimed and its resources transfer to the approving user.",
				},
			},
		},
		async (ctx) => {
			// ── Authenticate host JWT inline (same pattern as /agent/register) ──

			const authHeader = ctx.headers?.get("authorization");
			const bearerToken = authHeader?.replace(/^Bearer\s+/i, "");
			const hostJWT =
				bearerToken &&
				bearerToken !== authHeader &&
				bearerToken.split(".").length === 3
					? bearerToken
					: null;

			if (!hostJWT) {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			let decoded: ReturnType<typeof decodeJwt>;
			let header: ReturnType<typeof decodeProtectedHeader>;
			try {
				decoded = decodeJwt(hostJWT);
				header = decodeProtectedHeader(hostJWT);
			} catch {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			if (header.typ !== "host+jwt") {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			if (!decoded.aud || !verifyAudience(decoded.aud, ctx.context.baseURL)) {
				throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
			}

			const hostIdFromJwt =
				typeof decoded.iss === "string" ? decoded.iss : null;
			const hostInlinePubKey =
				decoded.host_public_key && typeof decoded.host_public_key === "object"
					? (decoded.host_public_key as AgentJWK)
					: null;

			let hostRecord: AgentHost | null = null;

			if (hostIdFromJwt) {
				hostRecord = await findHostByIdOrKid(
					ctx.context.adapter,
					hostIdFromJwt,
				);
			}

			if (hostRecord) {
				// ── Known host ──
				if (hostRecord.status === "revoked") {
					throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
				}
				if (!hostRecord.publicKey && !hostRecord.jwksUrl) {
					throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
				}

				let hostPubKey: AgentJWK;
				if (hostRecord.jwksUrl) {
					if (!header.kid) throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
					const key = await cache.getKeyByKid(hostRecord.jwksUrl, header.kid);
					if (!key) throw agentError("UNAUTHORIZED", ERR.INVALID_PUBLIC_KEY);
					hostPubKey = key;
				} else {
					hostPubKey = parseStoredPublicKey(hostRecord.publicKey);
				}

				const payload = await verifyJWT({
					jwt: hostJWT,
					publicKey: hostPubKey,
					maxAge: opts.jwtMaxAge,
					allowedAlgorithms: opts.allowedKeyAlgorithms,
				});
				// §4.2: iss identifies the host by either its registered id or
				// its JWK thumbprint (stored in the `kid` column for pre-enrolled hosts).
				if (
					!payload ||
					(payload.iss !== hostRecord.id && payload.iss !== hostRecord.kid)
				) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}

				// Bound to this endpoint when the client says so (clients before
				// @entro-auth/agent 2.3 send no htu).
				checkRequestBinding(ctx, payload, { method: "POST", required: false });
				if (!opts.dangerouslySkipJtiCheck) {
					if (!payload.jti) throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
					const jtiKey = `host:${hostRecord.id}:${payload.jti}`;
					if (
						jtiCache &&
						!(await jtiCache.claim(
							jtiKey,
							opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC,
						))
					) {
						throw agentError("UNAUTHORIZED", ERR.JWT_REPLAY);
					}
				}
			} else {
				// ── Unknown host — dynamic registration ──
				if (!(await isDynamicHostAllowed(opts, ctx))) {
					throw agentError("FORBIDDEN", ERR.DYNAMIC_HOST_REGISTRATION_DISABLED);
				}

				// A host the server does not know carries its key in the JWT; a
				// JWKS URL is never fetched on the word of an unverified JWT.
				const resolvedHostPubKey = hostInlinePubKey;
				if (!resolvedHostPubKey) {
					throw agentError(
						"UNAUTHORIZED",
						ERR.INVALID_JWT,
						"A host that registers itself must carry host_public_key.",
					);
				}

				await validatePublicKey(resolvedHostPubKey, opts.allowedKeyAlgorithms);

				const payload = await verifyJWT({
					jwt: hostJWT,
					publicKey: resolvedHostPubKey,
					maxAge: opts.jwtMaxAge,
					allowedAlgorithms: opts.allowedKeyAlgorithms,
				});
				if (!payload) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}
				// §4.2: an unknown host is identified by the thumbprint of the key
				// that verified its JWT, computed here; `iss` must name it.
				const hostThumbprint = await hostKeyThumbprint(resolvedHostPubKey);
				if (payload.iss !== hostThumbprint) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}
				if (!payload.aud || !verifyAudience(payload.aud, ctx.context.baseURL)) {
					throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
				}

				// Bound to this endpoint when the client says so (clients before
				// @entro-auth/agent 2.3 send no htu).
				checkRequestBinding(ctx, payload, { method: "POST", required: false });
				if (!opts.dangerouslySkipJtiCheck) {
					if (!payload.jti) throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
					const jtiKey = `host:${hostThumbprint}:${payload.jti}`;
					if (
						jtiCache &&
						!(await jtiCache.claim(
							jtiKey,
							opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC,
						))
					) {
						throw agentError("UNAUTHORIZED", ERR.JWT_REPLAY);
					}
				}

				// Only an agent's own host may claim it, and a host this server
				// has never seen has no agents.
				hostRecord = await findHostByKey(
					ctx.context.adapter,
					resolvedHostPubKey,
				);
				if (!hostRecord) {
					throw agentError("FORBIDDEN", ERR.UNAUTHORIZED);
				}
			}

			// ── Claim logic ──

			const {
				agent_id: targetAgentId,
				preferred_method: preferredMethod,
				login_hint: loginHint,
				binding_message: rawBindingMessage,
			} = ctx.body;

			const bindingMessage = rawBindingMessage
				? sanitizeDisplayText(rawBindingMessage, DISPLAY_LIMITS.bindingMessage)
				: undefined;

			const targetAgent = await ctx.context.adapter.findOne<Agent>({
				model: TABLE.agent,
				where: [{ field: "id", value: targetAgentId }],
			});

			if (!targetAgent) {
				throw agentError("NOT_FOUND", ERR.AGENT_NOT_FOUND);
			}

			// The claim comes from the host the agent runs on: the host verified above.
			if (targetAgent.hostId !== hostRecord.id) {
				throw agentError("FORBIDDEN", ERR.UNAUTHORIZED);
			}

			if (targetAgent.mode !== "autonomous") {
				throw agentError(
					"BAD_REQUEST",
					ERR.UNSUPPORTED_MODE,
					"Only autonomous agents can be claimed.",
				);
			}

			if (targetAgent.status === "claimed") {
				throw agentError(
					"CONFLICT",
					ERR.AGENT_CLAIMED,
					"This agent has already been claimed.",
				);
			}

			if (targetAgent.status !== "active") {
				throw agentError(
					"BAD_REQUEST",
					ERR.AGENT_NOT_FOUND,
					"Agent is not available for claiming.",
				);
			}

			const targetHost = await ctx.context.adapter.findOne<AgentHost>({
				model: TABLE.host,
				where: [{ field: "id", value: targetAgent.hostId }],
			});

			if (!targetHost) {
				throw agentError("NOT_FOUND", ERR.HOST_NOT_FOUND);
			}

			if (targetHost.userId) {
				throw agentError(
					"CONFLICT",
					ERR.AGENT_CLAIMED,
					"This agent's host is already owned by a user.",
				);
			}

			// ── Collect the autonomous agent's active capabilities ──

			const targetGrants =
				await ctx.context.adapter.findMany<AgentCapabilityGrant>({
					model: TABLE.grant,
					where: [{ field: "agentId", value: targetAgent.id }],
				});

			const activeCapabilities = targetGrants
				.filter((g) => g.status === "active")
				.map((g) => g.capability);

			// ── Build approval directly for the target agent ──

			const origin = new URL(ctx.context.baseURL).origin;
			const approval = await buildApprovalInfo(
				opts,
				ctx.context.adapter,
				ctx.context.internalAdapter,
				{
					origin,
					agentId: targetAgent.id,
					userId: null,
					agentName: targetAgent.name,
					hostId: targetAgent.hostId,
					capabilities: activeCapabilities,
					preferredMethod,
					loginHint,
					bindingMessage:
						bindingMessage ?? `Claim autonomous agent "${targetAgent.name}"`,
				},
			);

			emit(
				opts,
				{
					type: "approval.created",
					agentId: targetAgent.id,
					hostId: targetAgent.hostId,
					metadata: {
						type: "claim",
					},
				},
				ctx,
			);

			return ctx.json({
				agent_id: targetAgent.id,
				host_id: targetAgent.hostId,
				name: targetAgent.name,
				mode: targetAgent.mode,
				status: targetAgent.status,
				agent_capability_grants: formatGrantsResponse(
					targetGrants,
					opts.capabilities,
				),
				approval,
			});
		},
	);
}
