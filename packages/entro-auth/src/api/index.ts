import type { Endpoint, Middleware } from "@entro-auth/call";
import { createRouter, toResponse } from "@entro-auth/call";
import type {
	AuthContext,
	Awaitable,
	EntroAuthOptions,
	EntroAuthPlugin,
} from "@entro-auth/core";
import type { InternalLogger } from "@entro-auth/core/env";
import { logger } from "@entro-auth/core/env";
import {
	ATTR_CONTEXT,
	ATTR_HOOK_TYPE,
	ATTR_HTTP_RESPONSE_STATUS_CODE,
	ATTR_HTTP_ROUTE,
	createWithSpan,
} from "@entro-auth/core/instrumentation";
import { normalizePathname } from "@entro-auth/core/utils/url";
import type { OverrideMerge, UnionToIntersection } from "../types";
import { isAPIError } from "../utils/is-api-error";
import { originCheckMiddleware } from "./middlewares";
import { onRequestRateLimit } from "./rate-limiter";
import {
	accountInfo,
	callbackOAuth,
	changeEmail,
	changePassword,
	deleteUser,
	deleteUserCallback,
	error,
	getAccessToken,
	getSession,
	issueIdTokenNonce,
	linkSocialAccount,
	listDevices,
	listSessions,
	renewSession,
	listUserAccounts,
	ok,
	refreshToken,
	requestPasswordReset,
	requestPasswordResetCallback,
	resetPassword,
	revokeOtherSessions,
	revokeSession,
	revokeSessions,
	sendVerificationEmail,
	setInitialPassword,
	setPassword,
	signInEmail,
	signInSocial,
	signOut,
	signUpEmail,
	unlinkAccount,
	updateSession,
	updateUser,
	verifyEmail,
	verifyPassword,
	countUsers,
	findOrCreateUser,
	findUserByEmail,
	findUserById,
	findUsers,
} from "./routes";
import { toAuthEndpoints } from "./to-auth-endpoints";

export function checkEndpointConflicts(
	options: EntroAuthOptions,
	logger: InternalLogger,
) {
	const endpointRegistry = new Map<
		string,
		{ pluginId: string; endpointKey: string; methods: string[] }[]
	>();

	// Plugin endpoints are merged by key, so a later plugin's endpoint replaces
	// an earlier one and only the last is mounted.
	const endpoints = new Map<string, { pluginId: string; endpoint: Endpoint }>();
	for (const plugin of options.plugins ?? []) {
		for (const [key, endpoint] of Object.entries(plugin.endpoints ?? {})) {
			endpoints.set(key, { pluginId: plugin.id, endpoint });
		}
	}

	for (const [key, { pluginId, endpoint }] of endpoints) {
		// The router mounts neither an endpoint without a path nor a server-only one.
		if (!endpoint?.path || endpoint.options?.metadata?.SERVER_ONLY) continue;
		const path = endpoint.path;
		let methods: string[] = [];
		if (endpoint.options && "method" in endpoint.options) {
			if (Array.isArray(endpoint.options.method)) {
				methods = endpoint.options.method;
			} else if (typeof endpoint.options.method === "string") {
				methods = [endpoint.options.method];
			}
		}
		if (methods.length === 0) {
			methods = ["*"];
		}

		if (!endpointRegistry.has(path)) {
			endpointRegistry.set(path, []);
		}
		endpointRegistry.get(path)!.push({
			pluginId,
			endpointKey: key,
			methods,
		});
	}

	const conflicts: {
		path: string;
		plugins: string[];
		conflictingMethods: string[];
	}[] = [];
	for (const [path, entries] of endpointRegistry.entries()) {
		if (entries.length > 1) {
			const methodMap = new Map<string, string[]>();
			let hasConflict = false;

			for (const entry of entries) {
				for (const method of entry.methods) {
					if (!methodMap.has(method)) {
						methodMap.set(method, []);
					}
					methodMap.get(method)!.push(entry.pluginId);

					if (methodMap.get(method)!.length > 1) {
						hasConflict = true;
					}

					if (method === "*" && entries.length > 1) {
						hasConflict = true;
					} else if (method !== "*" && methodMap.has("*")) {
						hasConflict = true;
					}
				}
			}

			if (hasConflict) {
				const conflictingPlugins = new Set<string>();
				const conflictingMethods: string[] = [];

				for (const [method, plugins] of methodMap.entries()) {
					if (
						plugins.length > 1 ||
						(method === "*" && entries.length > 1) ||
						(method !== "*" && methodMap.has("*"))
					) {
						conflictingMethods.push(method);
						for (const pluginId of plugins) {
							conflictingPlugins.add(pluginId);
						}
					}
				}

				conflicts.push({
					path,
					plugins: [...conflictingPlugins],
					conflictingMethods,
				});
			}
		}
	}

	if (conflicts.length > 0) {
		const conflictMessages = conflicts
			.map(
				(conflict) =>
					`  - "${conflict.path}" [${conflict.conflictingMethods.join(", ")}] used by plugins: ${conflict.plugins.join(", ")}`,
			)
			.join("\n");
		logger.error(
			`Endpoint path conflicts detected! Multiple plugins are trying to use the same endpoint paths with conflicting HTTP methods:
${conflictMessages}

To resolve this, you can:
	1. Use only one of the conflicting plugins
	2. Configure the plugins to use different paths (if supported)
	3. Ensure plugins use different HTTP methods for the same path
`,
		);
	}
}

export function getEndpoints<Option extends EntroAuthOptions>(
	ctx: Awaitable<AuthContext>,
	options: Option,
) {
	const withSpan = createWithSpan(options);
	const pluginEndpoints =
		options.plugins?.reduce<Record<string, Endpoint>>((acc, plugin) => {
			return {
				...acc,
				...plugin.endpoints,
			};
		}, {}) ?? {};

	type PluginEndpoint = UnionToIntersection<
		Option["plugins"] extends Array<infer T>
			? T extends EntroAuthPlugin
				? T extends {
						endpoints: infer E;
					}
					? E
					: {}
				: {}
			: {}
	>;

	const middlewares =
		options.plugins
			?.map((plugin) =>
				plugin.middlewares?.map((m) => {
					const middleware = (async (context: any) => {
						const authContext = await ctx;
						return withSpan(
							`middleware ${m.path} ${plugin.id}`,
							{
								[ATTR_HOOK_TYPE]: "middleware",
								[ATTR_HTTP_ROUTE]: m.path,
								[ATTR_CONTEXT]: `plugin:${plugin.id}`,
							},
							() =>
								m.middleware({
									...context,
									context: {
										...authContext,
										...context.context,
									},
								}),
						);
					}) as Middleware;
					middleware.options = m.middleware.options;
					return {
						path: m.path,
						middleware,
					};
				}),
			)
			.filter((plugin) => plugin !== undefined)
			.flat() || [];

	const baseEndpoints = {
		signInSocial: signInSocial<Option>(),
		callbackOAuth,
		getSession: getSession<Option>(),
		signOut,
		signUpEmail: signUpEmail<Option>(),
		signInEmail: signInEmail<Option>(),
		resetPassword,
		verifyPassword,
		verifyEmail,
		sendVerificationEmail,
		changeEmail,
		changePassword,
		setPassword,
		setInitialPassword,
		updateSession: updateSession<Option>(),
		updateUser: updateUser<Option>(),
		deleteUser,
		requestPasswordReset,
		requestPasswordResetCallback,
		listDevices,
		listSessions: listSessions<Option>(),
		renewSession,
		revokeSession,
		revokeSessions,
		revokeOtherSessions,
		linkSocialAccount,
		issueIdTokenNonce,
		listUserAccounts,
		deleteUserCallback,
		unlinkAccount,
		refreshToken,
		getAccessToken,
		accountInfo,
		findUserById,
		findUserByEmail,
		findUsers,
		countUsers,
		findOrCreateUser,
	};
	const endpoints = {
		...baseEndpoints,
		...pluginEndpoints,
		ok,
		error,
	} as const;
	const api = toAuthEndpoints(endpoints, ctx);
	return {
		api: api as unknown as OverrideMerge<typeof endpoints, PluginEndpoint>,
		middlewares,
	};
}
export const router = <Option extends EntroAuthOptions>(
	ctx: AuthContext,
	options: Option,
) => {
	const withSpan = createWithSpan(options);
	const { api, middlewares } = getEndpoints(ctx, options);
	const basePath = new URL(ctx.baseURL).pathname;

	/** Hands a response to each plugin's `onResponse`; the first that answers one replaces it. */
	const applyOnResponse = async (res: Response, req: Request) => {
		for (const plugin of ctx.options.plugins || []) {
			if (plugin.onResponse) {
				const response = await withSpan(
					`onResponse ${plugin.id}`,
					{
						[ATTR_HOOK_TYPE]: "onResponse",
						[ATTR_CONTEXT]: `plugin:${plugin.id}`,
						[ATTR_HTTP_RESPONSE_STATUS_CODE]: res.status,
					},
					() => plugin.onResponse!(res, ctx, req),
				);
				if (response) {
					return response.response;
				}
			}
		}
		return res;
	};

	const reportError = async (e: unknown) => {
		if (isAPIError(e) && e.status === "FOUND") {
			return;
		}
		if (options.onAPIError?.throw) {
			throw e;
		}
		if (options.onAPIError?.onError) {
			try {
				await options.onAPIError.onError(e, ctx);
			} catch (hookError) {
				ctx.logger.error("onAPIError.onError threw", hookError);
			}
			return;
		}

		const optLogLevel = options.logger?.level;
		const log =
			optLogLevel === "error" ||
			optLogLevel === "warn" ||
			optLogLevel === "debug"
				? logger
				: undefined;
		if (options.logger?.disabled !== true) {
			if (
				e &&
				typeof e === "object" &&
				"message" in e &&
				typeof e.message === "string"
			) {
				if (
					e.message.includes("no column") ||
					e.message.includes("column") ||
					e.message.includes("relation") ||
					e.message.includes("table") ||
					e.message.includes("does not exist")
				) {
					ctx.logger?.error(e.message);
					return;
				}
			}

			if (isAPIError(e)) {
				if (e.status === "INTERNAL_SERVER_ERROR") {
					ctx.logger.error(e.status, e);
				}
				log?.error(e.message);
			} else {
				ctx.logger?.error(
					e && typeof e === "object" && "name" in e ? (e.name as string) : "",
					e,
				);
			}
		}
	};

	// Answer every error here. Otherwise the router's fallback also prints
	// unexpected errors with console.error, bypassing the logger and onAPIError.
	const onError = async (e: unknown): Promise<Response> => {
		await reportError(e);
		return isAPIError(e)
			? toResponse(e)
			: new Response(null, {
					status: 500,
					statusText: "Internal Server Error",
				});
	};

	return createRouter(api, {
		routerContext: ctx,
		openapi: {
			disabled: true,
		},
		basePath,
		routerMiddleware: [
			{
				path: "/**",
				middleware: originCheckMiddleware,
			},
			...middlewares,
		],
		allowedMediaTypes: ["application/json"],
		skipTrailingSlashes: options.advanced?.skipTrailingSlashes ?? false,
		async onRequest(req) {
			//handle disabled paths
			const disabledPaths = ctx.options.disabledPaths || [];
			const normalizedPath = normalizePathname(req.url, basePath);
			if (disabledPaths.includes(normalizedPath)) {
				return new Response("Not Found", { status: 404 });
			}

			const pendingSchemaCheck = ctx.checkSchema?.();
			if (pendingSchemaCheck) await pendingSchemaCheck;

			let currentRequest = req;

			const rateLimitResponse = await onRequestRateLimit(currentRequest, ctx);
			if (rateLimitResponse) {
				// Answered here, the router would not hand it to the plugins.
				return applyOnResponse(rateLimitResponse, currentRequest);
			}

			for (const plugin of ctx.options.plugins || []) {
				if (plugin.onRequest) {
					const response = await withSpan(
						`onRequest ${plugin.id}`,
						{
							[ATTR_HOOK_TYPE]: "onRequest",
							[ATTR_CONTEXT]: `plugin:${plugin.id}`,
						},
						() => plugin.onRequest!(currentRequest, ctx),
					);
					if (response && "response" in response) {
						// Answered here, like the rate limiter's answer above, the router
						// would not hand it to the plugins' `onResponse` (which translates
						// a refusal, for one).
						return applyOnResponse(response.response, currentRequest);
					}
					if (response && "request" in response) {
						currentRequest = response.request;
					}
				}
			}

			return currentRequest;
		},
		onResponse: applyOnResponse,
		onError,
	});
};

export {
	type AuthEndpoint,
	type AuthMiddleware,
	createAuthEndpoint,
	createAuthMiddleware,
	NO_STORE_HEADERS,
	optionsMiddleware,
} from "@entro-auth/core/api";
export { APIError } from "@entro-auth/core/error";
export { getIP } from "@entro-auth/core/utils/ip";
export { generateGenericState, parseGenericState } from "../state";
export { isAPIError } from "../utils/is-api-error";
export {
	alsoOnRefusal,
	type DispatchContext,
	dispatchAuthEndpoint,
} from "./dispatch";
export * from "./middlewares";
export * from "./routes";
export { addOAuthServerContext, getOAuthState } from "./state/oauth";
export { isSessionCookieReissued } from "./state/session-cookie";
export { markSessionOutsideStore } from "./state/session-source";
export {
	getShouldSkipSessionRefresh,
	setShouldSkipSessionRefresh,
} from "./state/should-session-refresh";
