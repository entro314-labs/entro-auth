import type { AuthMiddleware } from "@entro-auth/core/api";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { decodeJwt, decodeProtectedHeader } from "jose";
import { getAgentAuthAdapter } from "./adapter";
import { CLOCK_SKEW_TOLERANCE_SEC, TABLE } from "./constants";
import { emit } from "./emit";
import {
	AGENT_AUTH_ERROR_CODES,
	agentAuthChallenge,
	agentError,
} from "./errors";
import {
	checkHostAudience,
	findHostByIdOrKid,
	hostKeyThumbprint,
	verifyAudience,
} from "./routes/_helpers";
import {
	appRouteHtu,
	checkRequestBinding,
	refuseUnboundJwt,
} from "./routes/_request-binding";
import { VERIFY_REQUEST_PATH } from "./routes/verify-request";
import { parseCapabilityIds } from "./utils/capabilities";
import { parseStoredPublicKey, verifyJWT } from "./utils/crypto";
import type { JtiCacheStore } from "./utils/jti-cache";
import type { JwksCacheStore } from "./utils/jwks-cache";
import {
	claimHostJti,
	claimSecondaryStorageJti,
	claimSharedJti,
	EXECUTE_REPLAY_PATHS,
	SHARED_REPLAY_PATHS,
} from "./utils/replay";

function logBackgroundError(label: string) {
	return (err: unknown) => {
		console.error(`[agent-auth] background ${label} failed:`, err);
	};
}

import type {
	Agent,
	AgentCapabilityGrant,
	AgentHost,
	AgentJWK,
	AgentSession,
	AgentSessionUser,
	FullAdapter,
	HostSession,
	ResolvedAgentAuthOptions,
} from "./types";

async function resolveSessionUser(args: {
	opts: ResolvedAgentAuthOptions;
	ctx: Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];
	agent: Agent;
	host: AgentHost | null;
}): Promise<AgentSessionUser | null> {
	const { opts, ctx, agent, host } = args;

	const userId = agent.userId ?? host?.userId ?? null;
	if (userId) {
		const user = await ctx.context.internalAdapter.findUserById(userId);
		return (user as AgentSessionUser | null) ?? null;
	}

	if (opts.resolveAutonomousUser) {
		return opts.resolveAutonomousUser({
			ctx,
			hostId: host?.id ?? agent.hostId,
			hostName: host?.name ?? null,
			agentId: agent.id,
			agentMode: agent.mode,
		});
	}

	return null;
}

/** Hosts a development server without a configured base URL answers on. */
function isLoopbackHostname(hostname: string): boolean {
	return (
		hostname === "localhost" ||
		hostname.endsWith(".localhost") ||
		hostname === "127.0.0.1" ||
		hostname === "[::1]"
	);
}

/**
 * Without a configured base URL (development and test only), the base URL of
 * each request comes from its `Host` header. This refuses every agent-auth
 * request whose derived host is not a loopback name, so a server reachable
 * from elsewhere cannot be driven with a JWT made for another host by naming
 * that host.
 */
export function createLoopbackOnlyHook(opts: ResolvedAgentAuthOptions): {
	matcher: (context: { path?: string | undefined }) => boolean;
	handler: AuthMiddleware;
} {
	return {
		matcher: (context) => {
			const path = context.path ?? "";
			return (
				path === "/agent-configuration" ||
				["/agent/", "/capability/", "/host/"].some((prefix) =>
					path.startsWith(prefix),
				)
			);
		},
		handler: createAuthMiddleware(async (ctx) => {
			if (!opts.requestOriginFallback) return;
			const base = ctx.context.baseURL;
			if (!base || !isLoopbackHostname(new URL(base).hostname)) {
				throw agentError(
					"BAD_REQUEST",
					AGENT_AUTH_ERROR_CODES.INVALID_REQUEST,
					"Without a configured base URL this server answers on loopback hosts only (localhost, *.localhost, 127.0.0.1, [::1]). Configure baseURL.",
				);
			}
		}),
	};
}

export function createAgentAuthBeforeHook(
	opts: ResolvedAgentAuthOptions,
	jtiCache: JtiCacheStore,
	jwksCache?: JwksCacheStore,
): {
	matcher: (context: {
		path?: string | undefined;
		headers?: Headers | undefined;
	}) => boolean;
	handler: AuthMiddleware;
} {
	// Paths owned by this plugin. The before-hook is registered globally on the
	// auth instance, so it MUST scope itself to agent-auth's own endpoints —
	// otherwise it hijacks any request carrying a Bearer JWT, including tokens
	// bound for other plugins or core Entro Auth routes, and rejects them with
	// an AgentAuth challenge before their real owner ever runs.
	const AGENT_AUTH_PREFIXES = ["/agent/", "/capability/", "/host/"];
	// Bootstrap endpoints that establish identity and therefore must not require
	// an existing agent/host session.
	const UNAUTHENTICATED_PATHS = new Set(["/agent/register", "/agent/claim"]);

	return {
		matcher: (ctx: { path?: string; headers?: Headers }) => {
			const path = ctx.path;
			if (!path) return false;
			if (!AGENT_AUTH_PREFIXES.some((prefix) => path.startsWith(prefix)))
				return false;
			if (UNAUTHENTICATED_PATHS.has(path)) return false;
			const auth = ctx.headers?.get("authorization");
			if (!auth) return false;
			const bearer = auth.replace(/^Bearer\s+/i, "");
			if (!bearer || bearer === auth) return false;
			return bearer.split(".").length === 3;
		},
		handler: createAuthMiddleware(async (ctx) => {
			const challenge = agentAuthChallenge(ctx.context.baseURL);
			try {
				const db = getAgentAuthAdapter(
					ctx.context.adapter as FullAdapter,
					opts,
				);
				const bearer = ctx.headers
					?.get("authorization")
					?.replace(/^Bearer\s+/i, "")!;

				let decoded: ReturnType<typeof decodeJwt>;
				let header: ReturnType<typeof decodeProtectedHeader>;
				try {
					decoded = decodeJwt(bearer);
					header = decodeProtectedHeader(bearer);
				} catch {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}

				// §4.2/§4.5: MUST validate typ header
				const typ = header.typ;
				if (typ !== "host+jwt" && typ !== "agent+jwt") {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}
				// A JWT from a client that binds nothing (such as
				// @entro-auth/agent 2.2.0) is told to upgrade before anything else
				// is checked; its other claims, such as an execute URL as aud, would
				// otherwise answer with a less useful error. The full check follows
				// once the signature is verified.
				refuseUnboundJwt(decoded);

				// The request a JWT must be bound to (htu): this endpoint, or, for
				// `verifyAgentRequest`, the app route whose Request the app passed
				// to the server-only endpoint (no HTTP client can reach it).
				const appRequest =
					ctx.path === VERIFY_REQUEST_PATH ? ctx.request : undefined;
				const bindingTarget = appRequest
					? { htu: appRouteHtu(ctx, appRequest) }
					: {};

				// Validate aud (common to both token types) — §4.3: this server
				// (its base URL or origin), or the app route a JWT checked
				// through `verifyAgentRequest` is bound to.
				if (
					!decoded.aud ||
					!verifyAudience(decoded.aud, ctx.context.baseURL, bindingTarget.htu)
				) {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}

				// ── Host JWT path (typ: "host+jwt") ──
				if (typ === "host+jwt") {
					// §4.2: iss = JWK thumbprint is the host identifier
					const hostIdFromIss =
						typeof decoded.iss === "string" ? decoded.iss : null;
					if (!hostIdFromIss) {
						throw agentError(
							"UNAUTHORIZED",
							AGENT_AUTH_ERROR_CODES.INVALID_JWT,
						);
					}

					const host = await findHostByIdOrKid(
						ctx.context.adapter,
						hostIdFromIss,
					);

					const hostAllowed =
						host &&
						(host.publicKey || host.jwksUrl) &&
						(host.status === "active" ||
							(host.status === "pending" && ctx.path === "/agent/status"));

					if (!hostAllowed) {
						throw agentError(
							"UNAUTHORIZED",
							AGENT_AUTH_ERROR_CODES.AGENT_NOT_FOUND,
						);
					}

					let hostPubKey: AgentJWK | null = null;
					if (host.jwksUrl && jwksCache) {
						try {
							if (header.kid) {
								hostPubKey = await jwksCache.getKeyByKid(
									host.jwksUrl,
									header.kid,
									`host:${host.id}`,
								);
							}
						} catch (err) {
							console.error(
								"[agent-auth] JWKS fetch failed for host %s:",
								host.id,
								err,
							);
						}
					}
					if (!hostPubKey && host.publicKey) {
						hostPubKey = parseStoredPublicKey(host.publicKey);
					}
					if (!hostPubKey) {
						throw agentError(
							"UNAUTHORIZED",
							AGENT_AUTH_ERROR_CODES.INVALID_PUBLIC_KEY,
						);
					}
					const hostPayload = await verifyJWT({
						jwt: bearer,
						publicKey: hostPubKey,
						maxAge: opts.jwtMaxAge,
						allowedAlgorithms: opts.allowedKeyAlgorithms,
					});
					if (!hostPayload) {
						throw agentError(
							"UNAUTHORIZED",
							AGENT_AUTH_ERROR_CODES.INVALID_JWT,
						);
					}
					// Bound to this request (htu, htm, ath, htq), before its jti is
					// spent: a JWT sent with another request is refused without
					// burning the one it was made for.
					await checkRequestBinding(ctx, hostPayload, bindingTarget);
					// JTI replay (§3.5), keyed by the thumbprint of the key that
					// verified the JWT; recorded in shared storage on the routes
					// that create or change hosts and agents.
					await claimHostJti(ctx, {
						opts,
						jtiCache,
						thumbprint: await hostKeyThumbprint(hostPubKey),
						jti: hostPayload.jti,
						shared: SHARED_REPLAY_PATHS.has(ctx.path ?? ""),
					});
					await checkHostAudience(ctx, opts, host);
					const hostCaps = parseCapabilityIds(host.defaultCapabilities);
					const hostSession: HostSession = {
						host: {
							id: host.id,
							userId: host.userId,
							defaultCapabilities: hostCaps,
							status: host.status,
						},
					};
					(
						ctx.context as {
							hostSession?: HostSession;
						}
					).hostSession = hostSession;
					return { context: ctx };
				}

				// ── Agent JWT path (typ: "agent+jwt") ──
				const agentId = typeof decoded.sub === "string" ? decoded.sub : null;
				if (!agentId) {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}

				let agent = await db.findAgentById(agentId);

				if (!agent) {
					throw agentError(
						"UNAUTHORIZED",
						AGENT_AUTH_ERROR_CODES.AGENT_NOT_FOUND,
					);
				}

				// §4.5 steps 4-5: Verify iss matches the agent's host
				if (agent.hostId) {
					const issFromJwt =
						typeof decoded.iss === "string" ? decoded.iss : null;
					if (issFromJwt && issFromJwt !== agent.hostId) {
						const hostByIss = await db.findHostById(issFromJwt);
						if (!hostByIss || hostByIss.id !== agent.hostId) {
							throw agentError(
								"UNAUTHORIZED",
								AGENT_AUTH_ERROR_CODES.INVALID_JWT,
							);
						}
					}
				}

				if (agent.status === "revoked") {
					throw agentError("FORBIDDEN", AGENT_AUTH_ERROR_CODES.AGENT_REVOKED);
				}
				if (agent.status === "claimed") {
					throw agentError("FORBIDDEN", AGENT_AUTH_ERROR_CODES.AGENT_CLAIMED);
				}
				if (agent.status === "pending") {
					throw agentError("FORBIDDEN", AGENT_AUTH_ERROR_CODES.AGENT_PENDING);
				}
				if (agent.status === "rejected") {
					throw agentError("FORBIDDEN", AGENT_AUTH_ERROR_CODES.AGENT_REJECTED);
				}

				// Absolute lifetime check (§2.4)
				if (opts.absoluteLifetime > 0 && agent.createdAt) {
					const absExpiry =
						new Date(agent.createdAt).getTime() + opts.absoluteLifetime * 1000;
					if (Date.now() >= absExpiry) {
						const revokedAt = new Date();
						ctx.context.runInBackground(
							Promise.all([
								db.updateAgent(agent.id, {
									status: "revoked",
									publicKey: "",
									kid: null,
									updatedAt: revokedAt,
								}),
								db.revokeGrantsByAgent(agent.id, revokedAt),
							]).catch(logBackgroundError("revoke-expired-agent")),
						);
						throw agentError(
							"FORBIDDEN",
							AGENT_AUTH_ERROR_CODES.ABSOLUTE_LIFETIME_EXCEEDED,
						);
					}
				}

				let needsReactivation = agent.status === "expired";

				if (
					!needsReactivation &&
					agent.expiresAt &&
					new Date(agent.expiresAt) <= new Date()
				) {
					needsReactivation = true;
				}

				if (!needsReactivation && opts.agentMaxLifetime > 0) {
					const anchor = agent.activatedAt ?? agent.createdAt;
					if (anchor) {
						const maxExpiry =
							new Date(anchor).getTime() + opts.agentMaxLifetime * 1000;
						if (Date.now() >= maxExpiry) {
							needsReactivation = true;
						}
					}
				}

				let publicKey: AgentJWK | null = null;
				if (agent.jwksUrl && jwksCache) {
					try {
						if (header.kid) {
							publicKey = await jwksCache.getKeyByKid(
								agent.jwksUrl,
								header.kid,
								`host:${agent.hostId}`,
							);
						}
					} catch (err) {
						console.error(
							"[agent-auth] JWKS fetch failed for agent %s:",
							agent.id,
							err,
						);
					}
				}
				if (!publicKey && agent.publicKey) {
					publicKey = parseStoredPublicKey(agent.publicKey);
				}
				if (!publicKey) {
					throw agentError(
						"UNAUTHORIZED",
						AGENT_AUTH_ERROR_CODES.INVALID_PUBLIC_KEY,
					);
				}
				const payload = await verifyJWT({
					jwt: bearer,
					publicKey,
					maxAge: opts.jwtMaxAge,
					allowedAlgorithms: opts.allowedKeyAlgorithms,
				});

				if (!payload) {
					if (needsReactivation && agent.status === "active") {
						db.updateAgent(agent.id, {
							status: "expired",
							updatedAt: new Date(),
						}).catch(logBackgroundError("mark-agent-expired"));
					}
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}

				// Request binding (htu, htm, ath, htq) before the jti is spent: a
				// JWT sent with another request is refused without burning the one
				// it was made for.
				await checkRequestBinding(ctx, payload, bindingTarget);

				// JTI replay (§3.5) — partitioned by identity; recorded in shared
				// storage on the routes that change agents (an agent revoking
				// itself), in the replay cache on the request path.
				if (!payload.jti) {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.INVALID_JWT);
				}
				const jtiKey = `${agentId}:${payload.jti}`;
				const jtiMaxAge = opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC;
				const path = ctx.path ?? "";
				const first = SHARED_REPLAY_PATHS.has(path)
					? await claimSharedJti(ctx, `agent:${jtiKey}`, jtiMaxAge)
					: ((EXECUTE_REPLAY_PATHS.has(path)
							? await claimSecondaryStorageJti(
									ctx,
									`agent:${jtiKey}`,
									jtiMaxAge,
								)
							: null) ?? (await jtiCache.claim(jtiKey, jtiMaxAge)));
				if (!first) {
					throw agentError("UNAUTHORIZED", AGENT_AUTH_ERROR_CODES.JWT_REPLAY);
				}

				// The agent's host, and its base URL, before anything is written.
				const host = agent.hostId
					? await ctx.context.adapter.findOne<AgentHost>({
							model: TABLE.host,
							where: [
								{
									field: "id",
									value: agent.hostId,
								},
							],
						})
					: null;
				if (host) await checkHostAudience(ctx, opts, host);

				if (needsReactivation) {
					const reactivated = await db.transparentReactivation(agent);
					if (!reactivated) {
						throw agentError(
							"UNAUTHORIZED",
							AGENT_AUTH_ERROR_CODES.AGENT_EXPIRED,
						);
					}
					agent = reactivated;
					emit(
						opts,
						{
							type: "agent.reactivated",
							actorType: "system",
							agentId: agent.id,
							hostId: agent.hostId ?? undefined,
							metadata: { transparent: true },
						},
						ctx,
					);
				}

				const [user, grants] = await Promise.all([
					resolveSessionUser({ opts, ctx, agent, host }),
					ctx.context.adapter.findMany<AgentCapabilityGrant>({
						model: TABLE.grant,
						where: [
							{
								field: "agentId",
								value: agent.id,
							},
						],
					}),
				]);

				if (!user) {
					throw agentError(
						"UNAUTHORIZED",
						AGENT_AUTH_ERROR_CODES.AUTONOMOUS_OWNER_REQUIRED,
						"Could not resolve a session user for this agent.",
					);
				}

				const now = new Date();
				const activeGrants = grants.filter(
					(g) =>
						g.status === "active" &&
						(!g.expiresAt || new Date(g.expiresAt) > now),
				);

				// Intersect with JWT's capabilities claim (§5.3)
				let effectiveGrants = activeGrants;
				const jwtCaps = payload.capabilities;
				if (jwtCaps && Array.isArray(jwtCaps)) {
					const jwtCapSet = new Set(jwtCaps as string[]);
					effectiveGrants = activeGrants.filter((g) =>
						jwtCapSet.has(g.capability),
					);
				}

				const agentSession: AgentSession = {
					type: agent.mode,
					agentId: agent.id,
					userId: agent.userId ?? host?.userId ?? null,
					agent: {
						id: agent.id,
						name: agent.name,
						mode: agent.mode,
						capabilityGrants: effectiveGrants.map((g) => ({
							capability: g.capability,
							constraints: g.constraints ?? null,
							grantedBy: g.grantedBy,
							status: g.status,
						})),
						hostId: agent.hostId,
						createdAt: agent.createdAt,
						activatedAt: agent.activatedAt ?? null,
						metadata:
							typeof agent.metadata === "string"
								? JSON.parse(agent.metadata)
								: agent.metadata,
					},
					host: host
						? {
								id: host.id,
								userId: host.userId,
								status: host.status,
							}
						: null,
					user,
				};

				(
					ctx.context as {
						agentSession?: AgentSession;
					}
				).agentSession = agentSession;

				// Heartbeat
				if (!needsReactivation) {
					const hbNow = new Date();
					const heartbeat: Record<string, unknown> = {
						lastUsedAt: hbNow,
					};
					if (opts.agentSessionTTL > 0) {
						let newExpiry = hbNow.getTime() + opts.agentSessionTTL * 1000;
						const anchor = agent.activatedAt ?? agent.createdAt;
						if (opts.agentMaxLifetime > 0 && anchor) {
							const hardCap =
								new Date(anchor).getTime() + opts.agentMaxLifetime * 1000;
							newExpiry = Math.min(newExpiry, hardCap);
						}
						if (opts.absoluteLifetime > 0 && agent.createdAt) {
							const absCap =
								new Date(agent.createdAt).getTime() +
								opts.absoluteLifetime * 1000;
							newExpiry = Math.min(newExpiry, absCap);
						}
						heartbeat.expiresAt = new Date(newExpiry);
					}
					ctx.context.runInBackground(
						ctx.context.adapter
							.update({
								model: TABLE.agent,
								where: [
									{
										field: "id",
										value: agent.id,
									},
								],
								update: heartbeat,
							})
							.catch(logBackgroundError("agent-heartbeat")),
					);
				}

				if (ctx.path === "/agent/session") {
					return agentSession;
				}

				return { context: ctx };
			} catch (e) {
				// This hook runs only when a JWT is sent. On the routes that also
				// answer without one (the capability list and description), a JWT
				// that does not verify is refused like anywhere else, so a client
				// never takes the anonymous answer for its own.
				if (
					isAPIError(e) &&
					(e.statusCode === 401 || e.status === "UNAUTHORIZED")
				) {
					Object.assign(e.headers, challenge);
				}
				throw e;
			}
		}),
	};
}
