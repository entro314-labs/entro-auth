import { createAuthEndpoint } from "@entro-auth/core/api";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { decodeJwt, decodeProtectedHeader } from "jose";
import * as z from "zod";
import { CLOCK_SKEW_TOLERANCE_SEC, TABLE } from "../constants";
import type {
	Agent,
	AgentCapabilityGrant,
	AgentHost,
	AgentJWK,
	ResolvedAgentAuthOptions,
} from "../types";
import { verifyJWT } from "../utils/crypto";
import type { JtiCacheStore } from "../utils/jti-cache";
import type { JwksCacheStore } from "../utils/jwks-cache";
import {
	activeGrants,
	currentAudience,
	getCapabilityLocation,
	verifyAudience,
} from "./_helpers";

/**
 * POST /agent/introspect
 *
 * Token introspection endpoint (§6.10). Validates an agent JWT and
 * returns the agent's current status and capability grants. Enables
 * resource servers to verify agent JWTs without direct database access.
 *
 * A token without `aud` is inactive. An active answer carries the token's
 * verified `aud`, `htu`, `htm`, `ath`, `htq`, `jti` and `exp`: the service
 * at a capability `location` must check that `aud` and `htu` name its own
 * URL, `htm` the method, and `ath` and `htq` the SHA-256 digests of the body
 * bytes and query string it received. The `jti` is spent here, so the same
 * token introspects active only once.
 *
 * Inspired by RFC 7662 (OAuth 2.0 Token Introspection).
 */
export function introspect(
	opts: ResolvedAgentAuthOptions,
	jtiCache?: JtiCacheStore,
	jwksCache?: JwksCacheStore,
) {
	return createAuthEndpoint(
		"/agent/introspect",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				token: z.string(),
			}),
			metadata: {
				openapi: {
					description:
						"Validates an agent JWT and returns the agent's status and capability grants (§6.10).",
				},
			},
		},
		async (ctx) => {
			const { token } = ctx.body;
			const inactive = { active: false };

			let agentId: string;
			try {
				const decoded = decodeJwt(token);
				const tokenHeader = decodeProtectedHeader(token);
				// §4.5: introspected token must be an agent JWT
				if (tokenHeader.typ !== "agent+jwt") return ctx.json(inactive);
				if (!decoded.sub) return ctx.json(inactive);
				agentId = decoded.sub;
			} catch {
				return ctx.json(inactive);
			}

			const agent = await ctx.context.adapter.findOne<Agent>({
				model: TABLE.agent,
				where: [{ field: "id", value: agentId }],
			});

			if (!agent) return ctx.json(inactive);
			if (agent.status !== "active") return ctx.json(inactive);
			// With a dynamic base URL, an agent of a host created under another
			// allowed host is not active here (see checkHostAudience).
			if (opts.dynamicBaseURL && agent.hostId) {
				const host = await ctx.context.adapter.findOne<AgentHost>({
					model: TABLE.host,
					where: [{ field: "id", value: agent.hostId }],
				});
				if (host?.audience && host.audience !== currentAudience(ctx)) {
					return ctx.json(inactive);
				}
			}

			let publicKey: AgentJWK | null = null;

			if (agent.jwksUrl && jwksCache) {
				try {
					const header = decodeProtectedHeader(token);
					if (header.kid) {
						publicKey = await jwksCache.getKeyByKid(
							agent.jwksUrl,
							header.kid,
							`host:${agent.hostId}`,
						);
					}
				} catch {}
			}

			if (!publicKey && agent.publicKey) {
				try {
					const parsed: unknown = JSON.parse(agent.publicKey);
					if (parsed && typeof parsed === "object" && "kty" in parsed) {
						publicKey = parsed as AgentJWK;
					}
				} catch {}
			}

			if (!publicKey) return ctx.json(inactive);

			// A key the plugin refuses makes the token inactive, like a bad signature.
			const payload = await verifyJWT({
				jwt: token,
				publicKey,
				maxAge: opts.jwtMaxAge,
				allowedAlgorithms: opts.allowedKeyAlgorithms,
			}).catch((error: unknown) => {
				if (isAPIError(error)) return null;
				throw error;
			});

			if (!payload) return ctx.json(inactive);

			const jwtCaps = Array.isArray(payload.capabilities)
				? (payload.capabilities as string[])
				: [];
			const singleCapability = jwtCaps.length === 1 ? jwtCaps[0] : undefined;
			const expectedLocation =
				singleCapability === undefined
					? undefined
					: getCapabilityLocation(opts.capabilities, singleCapability);
			// A token names the service and the request it is for; one without
			// aud, or without all of htu, htm, ath and htq, names none, and a
			// service would have nothing to compare with what it received.
			if (
				typeof payload.htu !== "string" ||
				typeof payload.htm !== "string" ||
				typeof payload.ath !== "string" ||
				typeof payload.htq !== "string"
			) {
				return ctx.json(inactive);
			}
			if (
				!payload.aud ||
				!verifyAudience(payload.aud, ctx.context.baseURL, expectedLocation)
			) {
				return ctx.json(inactive);
			}

			if (jtiCache && typeof payload.jti === "string") {
				// Use same key format as middleware so introspection
				// correctly detects tokens already consumed by API calls
				const jtiKey = `${agent.id}:${payload.jti}`;
				// Marks it seen, so the same token can't be re-introspected.
				if (
					!(await jtiCache.claim(
						jtiKey,
						opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC,
					))
				) {
					return ctx.json(inactive);
				}
			}

			if (agent.expiresAt && new Date(agent.expiresAt) <= new Date()) {
				return ctx.json(inactive);
			}

			const grants = await ctx.context.adapter.findMany<AgentCapabilityGrant>({
				model: TABLE.grant,
				where: [{ field: "agentId", value: agent.id }],
			});

			let relevantGrants = activeGrants(grants);

			const capabilitiesClaim = payload.capabilities;
			if (Array.isArray(capabilitiesClaim)) {
				const jwtCaps = new Set<string>();
				for (const v of capabilitiesClaim) {
					if (typeof v === "string") jwtCaps.add(v);
				}
				if (jwtCaps.size > 0) {
					relevantGrants = relevantGrants.filter((g) =>
						jwtCaps.has(g.capability),
					);
				}
			}

			return ctx.json({
				active: true,
				agent_id: agent.id,
				host_id: agent.hostId,
				user_id: agent.userId ?? null,
				agent_capability_grants: relevantGrants.map((g) => ({
					capability: g.capability,
					status: g.status,
				})),
				mode: agent.mode,
				expires_at: agent.expiresAt
					? new Date(agent.expiresAt).toISOString()
					: null,
				// The verified claims a capability location's service compares
				// with the request it received: aud its own URL, htu that URL,
				// htm the method, ath and htq the body and query digests.
				aud: payload.aud,
				htu: payload.htu,
				htm: payload.htm,
				ath: payload.ath,
				htq: payload.htq,
				jti: payload.jti,
				exp: payload.exp,
			});
		},
	);
}
