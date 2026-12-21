import type { EntroAuthPlugin } from "@entro-auth/core";
import { isDevelopment, isTest } from "@entro-auth/core/env";
import { mergeSchema } from "entro-auth/db";
import { AGENT_AUTH_ERROR_CODES } from "./errors";
import {
	createAgentAuthBeforeHook,
	createLoopbackOnlyHook,
} from "./middleware";
import { createAgentRoutes } from "./routes";
import { agentSchema } from "./schema";
import type { AgentAuthOptions, ResolvedAgentAuthOptions } from "./types";
import { detectMlDsaSupport, isMlDsaAlgorithm } from "./utils/crypto";
import { createJtiCacheProxy } from "./utils/jti-cache";
import { createJwksCacheProxy } from "./utils/jwks-cache";
import { buildRateLimits } from "./utils/rate-limit";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"agent-auth": {
			creator: typeof agentAuth;
		};
	}
}

export const agentAuth = (options?: AgentAuthOptions) => {
	const opts: ResolvedAgentAuthOptions = {
		...options,
		allowedKeyAlgorithms: options?.allowedKeyAlgorithms ?? ["Ed25519"],
		jwtFormat: options?.jwtFormat ?? "simple",
		jwtMaxAge: options?.jwtMaxAge ?? 60,
		agentSessionTTL: options?.agentSessionTTL ?? 3600,
		agentMaxLifetime: options?.agentMaxLifetime ?? 86400,
		maxAgentsPerUser: options?.maxAgentsPerUser ?? 25,
		absoluteLifetime: options?.absoluteLifetime ?? 0,
		freshSessionWindow: options?.freshSessionWindow ?? 300,
		blockedCapabilities: options?.blockedCapabilities ?? [],
		allowDynamicHostRegistration:
			options?.allowDynamicHostRegistration ?? false,
		defaultHostCapabilities: options?.defaultHostCapabilities ?? [],
		modes: options?.modes ?? ["delegated", "autonomous"],
		deviceAuthorizationPage:
			options?.deviceAuthorizationPage ?? "/device/capabilities",
		approvalMethods: options?.approvalMethods ?? [
			"ciba",
			"device_authorization",
		],
		resolveApprovalMethod:
			options?.resolveApprovalMethod ??
			(({ preferredMethod, supportedMethods }) =>
				preferredMethod && supportedMethods.includes(preferredMethod)
					? preferredMethod
					: "device_authorization"),
		jtiCacheStorage: options?.jtiCacheStorage ?? "memory",
		jwksCacheStorage: options?.jwksCacheStorage ?? "memory",
		dangerouslySkipJtiCheck: options?.dangerouslySkipJtiCheck ?? false,
		requireHostKeyProof: options?.requireHostKeyProof ?? true,
		trustProxy: options?.trustProxy ?? false,
		dynamicBaseURL: false,
		requestOriginFallback: false,
		proofOfPresence: (() => {
			const enabled = options?.proofOfPresence?.enabled ?? false;
			if (!enabled) return { enabled: false, rpId: "", origin: [] };
			return {
				enabled: true,
				rpId: options?.proofOfPresence?.rpId ?? "",
				origin: options?.proofOfPresence?.origin
					? Array.isArray(options.proofOfPresence.origin)
						? options.proofOfPresence.origin
						: [options.proofOfPresence.origin]
					: [],
			};
		})(),
	};

	if (opts.capabilities) {
		for (const cap of opts.capabilities) {
			if (cap.location != null) {
				try {
					// oxlint-disable-next-line no-new -- the URL constructor validates the location and throws on bad input
					new URL(cap.location);
				} catch {
					throw new Error(
						`[agent-auth] Capability "${cap.name}" has an invalid location URL: "${cap.location}". ` +
							`The location must be an absolute URL (e.g. "https://api.example.com/execute").`,
					);
				}
			}
		}
	}

	const jtiCache = createJtiCacheProxy();
	const jwksCache = createJwksCacheProxy();
	const schema = mergeSchema(agentSchema(), opts.schema);
	const routes = createAgentRoutes(opts, jtiCache, jwksCache);

	return {
		id: "agent-auth",
		$ERROR_CODES: AGENT_AUTH_ERROR_CODES,
		async init(ctx) {
			// Agent and host JWTs are bound to this server's base URL. Without a
			// configured one the framework derives it from each request's Host
			// header, which a caller chooses. That is allowed only when NODE_ENV
			// names development or test (an unset NODE_ENV is not development),
			// and then only for loopback hosts (see the before hook below).
			if (!ctx.baseURL && typeof ctx.options.baseURL !== "object") {
				if (!isDevelopment() && !isTest()) {
					throw new Error(
						"[agent-auth] The agent auth plugin needs a configured base URL: set the baseURL option (or ENTRO_AUTH_URL), or a dynamic baseURL with allowedHosts. JWT audiences and request binding are checked against it. Only when NODE_ENV is development or test does it start without one.",
					);
				}
				opts.requestOriginFallback = true;
				ctx.logger.warn(
					"[agent-auth] No base URL is configured: JWT audiences and request binding are checked against the origin of each request, and only loopback hosts (localhost, *.localhost, 127.0.0.1, [::1]) are served. This works only when NODE_ENV is development or test; set the baseURL option (or ENTRO_AUTH_URL).",
				);
			}
			opts.dynamicBaseURL = typeof ctx.options.baseURL === "object";
			if (options?.trustProxy !== undefined) {
				ctx.logger.warn(
					"[agent-auth] trustProxy has no effect and will be removed: JWTs are checked against the base URL the framework resolved (baseURL, ENTRO_AUTH_URL, or the allowed host a request names under baseURL.allowedHosts).",
				);
			}
			const mlDsaAlgorithms =
				opts.allowedKeyAlgorithms.filter(isMlDsaAlgorithm);
			if (mlDsaAlgorithms.length > 0 && !(await detectMlDsaSupport())) {
				// Not advertised and not accepted: the runtime cannot verify them.
				opts.allowedKeyAlgorithms = opts.allowedKeyAlgorithms.filter(
					(alg) => !isMlDsaAlgorithm(alg),
				);
				ctx.logger.warn(
					`[agent-auth] allowedKeyAlgorithms lists ${mlDsaAlgorithms.join(", ")}, which this runtime's Web Crypto API cannot verify. ` +
						"Keys of these algorithms are refused and discovery does not list them. " +
						'ML-DSA needs Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the "webcrypto_modern_algorithms" compatibility flag.',
				);
			}
			if (opts.dangerouslySkipJtiCheck) {
				ctx.logger.warn(
					"[agent-auth] WARNING: dangerouslySkipJtiCheck is enabled — " +
						"JWT replay protection is DISABLED. " +
						"Never use this in production.",
				);
			}
			if (opts.proofOfPresence.enabled) {
				const needsDefaults =
					!opts.proofOfPresence.rpId ||
					opts.proofOfPresence.origin.length === 0;
				// The WebAuthn relying party defaults to the configured base URL;
				// with none, or one per allowed host, it must be named.
				if (needsDefaults && !ctx.baseURL) {
					throw new Error(
						"[agent-auth] proofOfPresence needs rpId and origin when the base URL is not one configured URL (no baseURL, or baseURL.allowedHosts): set proofOfPresence.rpId and proofOfPresence.origin.",
					);
				}
				if (needsDefaults) {
					const baseUrl = new URL(ctx.baseURL);
					if (!opts.proofOfPresence.rpId) {
						opts.proofOfPresence.rpId = baseUrl.hostname;
					}
					if (opts.proofOfPresence.origin.length === 0) {
						opts.proofOfPresence.origin = [baseUrl.origin];
					}
				}

				const hasPasskeyTable = ctx.tables?.["passkey"] != null;
				if (!hasPasskeyTable) {
					ctx.logger.warn(
						"[agent-auth] proofOfPresence is enabled but the passkey plugin " +
							"is not installed. WebAuthn-gated approvals require " +
							"@entro-auth/passkey to be added to your plugins array " +
							"so users can register authenticators.",
					);
				}
			}
			if (ctx.secondaryStorage) {
				const jtiUseSecondary =
					opts.jtiCacheStorage === "secondary-storage" ||
					opts.jtiCacheStorage !== "memory";
				if (jtiUseSecondary) {
					jtiCache.useSecondaryStorage(ctx.secondaryStorage);
				}

				const jwksUseSecondary =
					opts.jwksCacheStorage === "secondary-storage" ||
					opts.jwksCacheStorage !== "memory";
				if (jwksUseSecondary) {
					jwksCache.useSecondaryStorage(ctx.secondaryStorage);
				}

				if (opts.jtiCacheStorage === "memory") {
					ctx.logger.warn(
						"[agent-auth] JTI cache is using in-memory storage while secondaryStorage " +
							"is available. Set jtiCacheStorage: 'secondary-storage' for multi-instance deployments.",
					);
				}
				if (opts.jwksCacheStorage === "memory") {
					ctx.logger.warn(
						"[agent-auth] JWKS cache is using in-memory storage while secondaryStorage " +
							"is available. Set jwksCacheStorage: 'secondary-storage' for multi-instance deployments.",
					);
				}
			}
		},
		hooks: {
			before: [
				createLoopbackOnlyHook(opts),
				createAgentAuthBeforeHook(opts, jtiCache, jwksCache),
			],
		},
		endpoints: {
			getAgentConfiguration: routes.getAgentConfiguration,
			register: routes.register,
			listAgents: routes.listAgents,
			getAgent: routes.getAgent,
			updateAgent: routes.updateAgent,
			revokeAgent: routes.revokeAgent,
			revokeCapability: routes.revokeCapability,
			rotateKey: routes.rotateKey,
			reactivateAgent: routes.reactivateAgent,
			getAgentSession: routes.getAgentSession,
			agentVerifyRequest: routes.verifyRequest,
			cleanupAgents: routes.cleanupAgents,
			requestCapability: routes.requestCapability,
			approveCapability: routes.approveCapability,
			listCapabilities: routes.listCapabilities,
			describeCapability: routes.describeCapability,
			executeCapability: routes.executeCapability,
			batchExecuteCapability: routes.batchExecuteCapability,
			agentStatus: routes.agentStatus,
			introspect: routes.introspect,
			grantCapability: routes.grantCapability,
			createHost: routes.createHost,
			enrollHost: routes.enrollHost,
			listHosts: routes.listHosts,
			getHost: routes.getHost,
			revokeHost: routes.revokeHost,
			updateHost: routes.updateHost,
			rotateHostKey: routes.rotateHostKey,
			cibaAuthorize: routes.cibaAuthorize,
			cibaPending: routes.cibaPending,
			// Not `deviceCode`: endpoints of every plugin share one namespace, and the
			// device authorization plugin already serves /device/code under that name.
			agentDeviceCode: routes.deviceCode,
			claimAgent: routes.claimAgent,
		} as const,
		rateLimit: buildRateLimits(options?.rateLimit),
		schema,
		options,
	} satisfies EntroAuthPlugin;
};

export { AGENT_AUTH_ERROR_CODES, agentError } from "./errors";
export { asyncResult, streamResult } from "./execute-helpers";
export type { BatchResponseItem } from "./routes/batch-execute-capability";
export type * from "./types";
export { verifyAgentRequest } from "./verify-agent-request";
export { agentConfigurationHandler } from "./well-known";
