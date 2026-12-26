import type {
	EntroAuthOptions,
	GenericEndpointContext,
} from "@entro-auth/core";
import { createAuthEndpoint, createAuthMiddleware } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";

import * as z from "zod";
import { hasServerSessionStore } from "../../context/store-capabilities";
import {
	createSessionStore,
	decodeCookieCache,
	deleteSessionCookie,
	expireCookie,
	getChunkedCookie,
	getSessionCookieMaxAge,
	handSessionToBearer,
	limitEarlierCookieCache,
	readSignedCookie,
	renewSignedSessionCookies,
	setCookieCache,
	setSessionCookie,
} from "../../cookies";
import { getSessionQuerySchema } from "../../cookies/session-store";
import { parseSessionOutput, parseUserOutput } from "../../db";
import type { Prettify, Session, User } from "../../types";
import { isActorSession } from "../../utils/actor-session";
import {
	capSessionExpiresAt,
	getDate,
	getSessionExpiryLimit,
} from "../../utils/date";
import { isAPIError } from "../../utils/is-api-error";
import { checkPassword } from "../../utils/password";
import { getShouldSkipSessionRefresh } from "../state/should-session-refresh";

/**
 * Whether every plugin's `validateSession` accepts a resolved session.
 *
 * Call it before issuing cookies for a session that was resolved without
 * going through `getSession`, such as when switching to another stored
 * session. A validator that throws propagates the error.
 */
export async function isSessionAccepted(
	ctx: GenericEndpointContext,
	data: {
		session: Session & Record<string, unknown>;
		user: User & Record<string, unknown>;
	},
): Promise<boolean> {
	for (const plugin of ctx.context.options.plugins ?? []) {
		if (
			plugin.validateSession &&
			(await plugin.validateSession(data, ctx)) !== true
		) {
			return false;
		}
	}
	return true;
}

export const getSession = <Option extends EntroAuthOptions>() =>
	createAuthEndpoint(
		"/get-session",
		{
			method: ["GET", "POST"],
			operationId: "getSession",
			query: getSessionQuerySchema,
			requireHeaders: true,
			// POST only triggers a refresh, so a bodyless one must not hit the media type check.
			disableBody: true,
			metadata: {
				openapi: {
					operationId: "getSession",
					description: "Get the current session",
					responses: {
						"200": {
							description: "Success",
							content: {
								"application/json": {
									schema: {
										// entro-auth-call's OpenAPI schema type doesn't yet model OAS 3.1 union `type`.
										type: ["object", "null"] as unknown as "object",
										properties: {
											session: {
												$ref: "#/components/schemas/Session",
											},
											user: {
												$ref: "#/components/schemas/User",
											},
										},
										required: ["session", "user"],
									},
								},
							},
						},
					},
				},
			},
		},
		async (
			ctx,
		): Promise<{
			session: Session<Option["session"], Option["plugins"]>;
			user: User<Option["user"], Option["plugins"]>;
		} | null> => {
			ctx.setHeader("cache-control", "no-store");
			ctx.setHeader("pragma", "no-cache");
			// A call made through `auth.api.$asUser` has no cookie: its session
			// is the actor's.
			const actor = ctx.context.session;
			if (actor && isActorSession(actor.session)) {
				return ctx.json({
					session: parseSessionOutput(ctx.context.options, actor.session),
					user: parseUserOutput(ctx.context.options, actor.user),
				} as {
					session: Session<Option["session"], Option["plugins"]>;
					user: User<Option["user"], Option["plugins"]>;
				});
			}
			// Hooks may read the session only when this request returns one.
			ctx.context.session = null;

			const deferSessionRefresh =
				ctx.context.options.session?.deferSessionRefresh;
			const isPostRequest = ctx.method === "POST";

			if (isPostRequest && !deferSessionRefresh) {
				throw APIError.from(
					"METHOD_NOT_ALLOWED",
					BASE_ERROR_CODES.METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED,
				);
			}

			try {
				const cookieCacheEnabled =
					ctx.context.options.session?.cookieCache?.enabled === true;
				const sessionToken = await readSignedCookie(
					ctx,
					ctx.context.authCookies.sessionToken.name,
				);
				const sessionCookieToken = sessionToken && sessionToken.value;
				// Only where the token read is the bearer's own: in a before hook it
				// is still the cookie's.
				const { bearer: sent } = ctx.context.sessionCookieRecord ?? {};
				const bearer =
					sent?.sessionToken === sessionCookieToken ? sent : undefined;
				// Beside a bearer token's session the cookies are another one's, and
				// a caller that asked for no refresh is after the session only: the
				// response leaves every cookie as it is.
				const keepsCookies = !!bearer?.sessionId || !!ctx.query?.disableRefresh;

				if (!sessionCookieToken && cookieCacheEnabled) {
					return null;
				}

				const sessionDataCookie = getChunkedCookie(
					ctx,
					ctx.context.authCookies.sessionData.name,
				);
				if (sessionDataCookie && !cookieCacheEnabled && !keepsCookies) {
					const sessionStore = createSessionStore(
						ctx.context.authCookies.sessionData.name,
						ctx.context.authCookies.sessionData.attributes,
						ctx,
					);
					sessionStore.setCookies(sessionStore.clean());
				}
				if (!sessionToken || !sessionCookieToken) {
					return null;
				}

				const shouldUseCookieCache =
					cookieCacheEnabled && !ctx.query?.disableCookieCache;
				const decodedCache =
					shouldUseCookieCache && sessionDataCookie
						? await decodeCookieCache(ctx, sessionDataCookie)
						: null;
				if (
					shouldUseCookieCache &&
					sessionDataCookie &&
					!decodedCache &&
					!keepsCookies
				) {
					expireCookie(ctx, ctx.context.authCookies.sessionData);
				}
				// An earlier secret is kept so that people stay signed in, but it may
				// be known to somebody. Where sessions are stored, the store says
				// whether there is such a session and whose it is, and the cache is
				// written anew from it.
				const cacheNeedsStore =
					!!decodedCache &&
					!(decodedCache.current && sessionToken.current) &&
					isStateful(ctx);
				let sessionDataPayload = cacheNeedsStore ? null : decodedCache;
				if (sessionDataPayload && !sessionDataPayload.current) {
					sessionDataPayload = limitEarlierCookieCache(ctx, sessionDataPayload);
				}

				// Beside another session's cookie, the marker is that session's.
				const dontRememberMe = bearer?.besideCookie
					? null
					: await readSignedCookie(
							ctx,
							ctx.context.authCookies.dontRememberToken.name,
						);
				// Before each answer that gives the session.
				const renewSignedCookies = async ({
					id: sessionId,
					userId,
					expiresAt,
				}: Pick<Session, "id" | "userId" | "expiresAt">) => {
					if (ctx.query?.disableRefresh) return;
					await renewSignedSessionCookies(ctx, {
						sessionToken,
						dontRememberMe,
						cookieCache: sessionDataPayload,
						sessionId,
						userId,
						expiresAt,
					});
				};
				const markReissued = () => {
					const record = ctx.context.sessionCookieRecord;
					if (record) record.reissued = sessionCookieToken;
				};

				/**
				 * If session data is present in the cookie, check if it should be used or refreshed
				 */
				if (sessionDataPayload?.session) {
					const session = sessionDataPayload.session;

					let shouldExpireCookieCache =
						session.session.token !== sessionCookieToken;

					if (!shouldExpireCookieCache) {
						const versionConfig =
							ctx.context.options.session?.cookieCache?.version;
						let expectedVersion = "1";
						if (versionConfig) {
							if (typeof versionConfig === "string") {
								expectedVersion = versionConfig;
							} else if (typeof versionConfig === "function") {
								const result = versionConfig(session.session, session.user);
								expectedVersion =
									result instanceof Promise ? await result : result;
							}
						}

						const cookieVersion = session.version || "1";
						shouldExpireCookieCache = cookieVersion !== expectedVersion;
					}

					if (!shouldExpireCookieCache) {
						const now = Date.now();
						const cachedSessionExpiresAt = new Date(
							session.session.expiresAt as unknown as string | number | Date,
						).getTime();
						shouldExpireCookieCache =
							sessionDataPayload.expiresAt < now ||
							!Number.isFinite(cachedSessionExpiresAt) ||
							cachedSessionExpiresAt < now;
					}

					if (shouldExpireCookieCache) {
						if (!keepsCookies) {
							expireCookie(ctx, ctx.context.authCookies.sessionData);
						}
					} else {
						// Rehydrate date fields from JSON strings
						const hydrated = {
							session: {
								...session.session,
								expiresAt: new Date(session.session.expiresAt),
								createdAt: new Date(session.session.createdAt),
								updatedAt: new Date(session.session.updatedAt),
							},
							user: {
								...session.user,
								createdAt: new Date(session.user.createdAt),
								updatedAt: new Date(session.user.updatedAt),
							},
						};
						if (!(await isSessionAccepted(ctx, hydrated))) {
							ctx.context.session = null;
							return ctx.json(null);
						}
						if (bearer) {
							bearer.sessionId = session.session.id;
							bearer.userId = session.user.id;
						}
						// Check if the cookie cache needs to be refreshed based on refreshCache
						const cookieRefreshCache =
							ctx.context.sessionConfig.cookieRefreshCache;

						if (cookieRefreshCache === false) {
							// If refreshCache is disabled, return the session from cookie as-is
							ctx.context.session = session;
							// Parse session and user to ensure additionalFields are included
							const parsedSession = parseSessionOutput(
								ctx.context.options,
								hydrated.session,
							);
							const parsedUser = parseUserOutput(
								ctx.context.options,
								hydrated.user,
							);
							await renewSignedCookies(session.session);
							return ctx.json({
								session: parsedSession,
								user: parsedUser,
							} as {
								session: Session<Option["session"], Option["plugins"]>;
								user: User<Option["user"], Option["plugins"]>;
							});
						}

						const timeUntilExpiry = sessionDataPayload.expiresAt - Date.now();
						const updateAge = cookieRefreshCache.updateAge * 1000; // Convert to milliseconds
						const shouldSkipSessionRefresh =
							await getShouldSkipSessionRefresh();

						const isDue =
							timeUntilExpiry < updateAge && !shouldSkipSessionRefresh;
						if (isDue && ctx.query?.disableRefresh) {
							ctx.context.logger.debug(
								"The session cookies are due for a refresh and were left as they are: the session was read with disableRefresh.",
							);
						} else if (isDue) {
							const refreshedSession = {
								session: {
									...session.session,
								},
								user: session.user,
								updatedAt: Date.now(),
							};

							// Set the refreshed cookie cache
							await setCookieCache(ctx, refreshedSession, !!dontRememberMe);

							// Also refresh the session_token cookie expiry
							const { token, createdAt } = session.session;
							if (!(await handSessionToBearer(ctx, session.session))) {
								const { sessionToken: cookie } = ctx.context.authCookies;
								await ctx.setSignedCookie(
									cookie.name,
									token,
									ctx.context.secret,
									{
										...cookie.attributes,
										maxAge: dontRememberMe
											? undefined
											: getSessionCookieMaxAge(ctx, createdAt),
									},
								);
							}
							markReissued();

							// Parse session and user to ensure additionalFields are included
							// Rehydrate date fields from JSON strings before parsing
							const parsedRefreshedSession = parseSessionOutput(
								ctx.context.options,
								{
									...refreshedSession.session,
									expiresAt: new Date(refreshedSession.session.expiresAt),
									createdAt: new Date(refreshedSession.session.createdAt),
									updatedAt: new Date(refreshedSession.session.updatedAt),
								},
							);
							const parsedRefreshedUser = parseUserOutput(ctx.context.options, {
								...refreshedSession.user,
								createdAt: new Date(refreshedSession.user.createdAt),
								updatedAt: new Date(refreshedSession.user.updatedAt),
							});
							ctx.context.session = {
								session: parsedRefreshedSession,
								user: parsedRefreshedUser,
							};
							await renewSignedCookies(session.session);
							return ctx.json({
								session: parsedRefreshedSession,
								user: parsedRefreshedUser,
							} as {
								session: Session<Option["session"], Option["plugins"]>;
								user: User<Option["user"], Option["plugins"]>;
							});
						}

						// Parse session and user to ensure additionalFields are included
						const parsedSession = parseSessionOutput(
							ctx.context.options,
							hydrated.session,
						);
						const parsedUser = parseUserOutput(
							ctx.context.options,
							hydrated.user,
						);
						ctx.context.session = {
							session: parsedSession,
							user: parsedUser,
						};
						await renewSignedCookies(session.session);
						return ctx.json({
							session: parsedSession,
							user: parsedUser,
						} as {
							session: Session<Option["session"], Option["plugins"]>;
							user: User<Option["user"], Option["plugins"]>;
						});
					}
				}

				const session =
					await ctx.context.internalAdapter.findSession(sessionCookieToken);
				if (!session || session.session.expiresAt < new Date()) {
					if (!ctx.query?.disableRefresh) deleteSessionCookie(ctx);
					if (session) {
						/**
						 * if session expired clean up the session
						 * Only delete on POST when deferSessionRefresh is enabled
						 */
						if (!deferSessionRefresh || isPostRequest) {
							await ctx.context.internalAdapter.deleteSession(
								session.session.token,
							);
						}
					}
					return ctx.json(null);
				}
				if (!(await isSessionAccepted(ctx, session))) {
					return ctx.json(null);
				}
				if (bearer) {
					bearer.sessionId = session.session.id;
					bearer.userId = session.user.id;
				}
				ctx.context.session = session;
				/**
				 * We don't need to update the session if the user doesn't want to be remembered
				 * or if the session refresh is disabled
				 */
				if (dontRememberMe || ctx.query?.disableRefresh) {
					if (cacheNeedsStore && !ctx.query?.disableRefresh) {
						await setCookieCache(ctx, session, !!dontRememberMe);
					}
					// Parse session and user to ensure additionalFields are included
					const parsedSession = parseSessionOutput(
						ctx.context.options,
						session.session,
					);
					const parsedUser = parseUserOutput(ctx.context.options, session.user);
					await renewSignedCookies(session.session);
					return ctx.json({
						session: parsedSession,
						user: parsedUser,
					} as {
						session: Session<Option["session"], Option["plugins"]>;
						user: User<Option["user"], Option["plugins"]>;
					});
				}
				const expiresIn = ctx.context.sessionConfig.expiresIn;
				const updateAge = ctx.context.sessionConfig.updateAge;
				/**
				 * Calculate last updated date to throttle write updates to database
				 * Formula: ({expiry date} - sessionMaxAge) + sessionUpdateAge
				 *
				 * e.g. ({expiry date} - 30 days) + 1 hour
				 *
				 * inspired by: https://github.com/nextauthjs/next-auth/blob/main/packages/core/src/lib/actions/session.ts
				 */
				const sessionIsDueToBeUpdatedDate =
					session.session.expiresAt.valueOf() -
					expiresIn * 1000 +
					updateAge * 1000;
				const shouldBeUpdated = sessionIsDueToBeUpdatedDate <= Date.now();
				const disableRefresh =
					ctx.query?.disableRefresh ||
					ctx.context.options.session?.disableSessionRefresh;
				const shouldSkipSessionRefresh = await getShouldSkipSessionRefresh();
				// A session at its absolute lifetime is not extended any further.
				const expiryLimit = getSessionExpiryLimit(
					ctx.context.options,
					session.session.createdAt,
				);
				const needsRefresh =
					shouldBeUpdated &&
					session.session.expiresAt.getTime() < expiryLimit &&
					!disableRefresh &&
					!shouldSkipSessionRefresh;

				/**
				 * When deferSessionRefresh is enabled and this is a GET request,
				 * return the session without performing writes, but include needsRefresh flag
				 */
				if (deferSessionRefresh && !isPostRequest) {
					await setCookieCache(ctx, session, !!dontRememberMe);
					const parsedSession = parseSessionOutput(
						ctx.context.options,
						session.session,
					);
					const parsedUser = parseUserOutput(ctx.context.options, session.user);
					await renewSignedCookies(session.session);
					return ctx.json({
						session: parsedSession,
						user: parsedUser,
						needsRefresh,
					} as unknown as {
						session: Session<Option["session"], Option["plugins"]>;
						user: User<Option["user"], Option["plugins"]>;
					});
				}

				if (needsRefresh) {
					const updatedSession =
						await ctx.context.internalAdapter.updateSession(
							session.session.token,
							{
								expiresAt: capSessionExpiresAt(
									ctx.context.options,
									session.session.createdAt,
									getDate(expiresIn, "sec"),
								),
								updatedAt: new Date(),
							},
						);
					if (!updatedSession) {
						/**
						 * Handle case where session update fails (e.g., concurrent deletion)
						 */
						deleteSessionCookie(ctx);
						throw APIError.from(
							"UNAUTHORIZED",
							BASE_ERROR_CODES.FAILED_TO_GET_SESSION,
						);
					}
					await setSessionCookie(
						ctx,
						{
							session: updatedSession,
							user: session.user,
						},
						false,
					);
					markReissued();

					// Parse session and user to ensure additionalFields are included
					const parsedUpdatedSession = parseSessionOutput(
						ctx.context.options,
						updatedSession,
					);
					const parsedUser = parseUserOutput(ctx.context.options, session.user);
					return ctx.json({
						session: parsedUpdatedSession,
						user: parsedUser,
					} as unknown as {
						session: Session<Option["session"], Option["plugins"]>;
						user: User<Option["user"], Option["plugins"]>;
					});
				}
				await setCookieCache(ctx, session, !!dontRememberMe);
				// Parse session and user to ensure additionalFields are included
				const parsedSession = parseSessionOutput(
					ctx.context.options,
					session.session,
				);
				const parsedUser = parseUserOutput(ctx.context.options, session.user);
				await renewSignedCookies(session.session);
				return ctx.json({
					session: parsedSession,
					user: parsedUser,
				} as {
					session: Session<Option["session"], Option["plugins"]>;
					user: User<Option["user"], Option["plugins"]>;
				});
			} catch (error) {
				ctx.context.session = null;
				if (isAPIError(error)) {
					throw error;
				}
				ctx.context.logger.error("INTERNAL_SERVER_ERROR", error);
				throw APIError.from(
					"INTERNAL_SERVER_ERROR",
					BASE_ERROR_CODES.FAILED_TO_GET_SESSION,
					{ cause: error },
				);
			}
		},
	);

/**
 * Whether the deployment keeps sessions in a durable server-side store
 * (a database or secondary storage) rather than only in the signed cookie.
 *
 * Sensitive operations use this to decide whether the cookie cache is merely an
 * optimization that must be bypassed for an authoritative read (`true`), or the
 * only place the session lives and therefore the authority itself (`false`, for
 * stateless / DB-less deployments). Pass the result as `disableCookieCache` so a
 * revoked-but-cached session cannot authorize a sensitive action.
 */
export const isStateful = (ctx: GenericEndpointContext): boolean =>
	hasServerSessionStore(ctx.context.options);

export const getSessionFromCtx = async <
	U extends Record<string, any> = Record<string, any>,
	S extends Record<string, any> = Record<string, any>,
>(
	ctx: GenericEndpointContext,
	config?:
		| {
				disableCookieCache?: boolean;
				disableRefresh?: boolean;
		  }
		| undefined,
) => {
	if (ctx.context.session) {
		return ctx.context.session as {
			session: S & Session;
			user: U & User;
		};
	}

	const session = await getSession()({
		...ctx,
		body: undefined,
		method: "GET",
		asResponse: false,
		headers: ctx.headers!,
		returnHeaders: true,
		returnStatus: false,
		query: {
			...config,
			...ctx.query,
			// `disableCookieCache`/`disableRefresh` only ever make validation
			// stricter, so OR the caller's intent with the request. A caller that
			// forces strict validation must not be weakened by a request query
			// param (e.g. `?disableCookieCache=`), which the plain merge would let
			// override the forced value back to false.
			disableCookieCache:
				config?.disableCookieCache || ctx.query?.disableCookieCache,
			disableRefresh: config?.disableRefresh || ctx.query?.disableRefresh,
		},
	}).catch(() => {
		return null;
	});
	if (!session) {
		ctx.context.session = null;
		return null;
	}
	if (session.headers) {
		session.headers.forEach((value, key) => {
			const lowerKey = key.toLowerCase();
			// /get-session response cache headers must not leak onto endpoints
			// that resolve the session via getSessionFromCtx.
			if (lowerKey === "cache-control" || lowerKey === "pragma") {
				return;
			}
			if (lowerKey === "set-cookie") {
				ctx.responseHeaders.append(key, value);
			} else {
				ctx.responseHeaders.set(key, value);
			}
		});
	}
	ctx.context.session = session.response;
	return session.response as {
		session: S & Session;
		user: U & User;
	} | null;
};

/**
 * Reads the session from the source that can authorize sensitive work.
 *
 * Stateful deployments must re-read the server-side session store because an
 * earlier hook may have populated `ctx.context.session` from cookie cache.
 * Stateless deployments keep the signed cookie as the session record.
 */
export const getAuthoritativeSessionFromCtx = async <
	U extends Record<string, any> = Record<string, any>,
	S extends Record<string, any> = Record<string, any>,
>(
	ctx: GenericEndpointContext,
) => {
	// No person signed in to the session of a call made through
	// `auth.api.$asUser`, so it cannot authorize sensitive work.
	if (ctx.context.session && isActorSession(ctx.context.session.session)) {
		throw APIError.from("FORBIDDEN", BASE_ERROR_CODES.SESSION_NOT_FRESH);
	}
	if (!isStateful(ctx)) {
		return getSessionFromCtx<U, S>(ctx);
	}

	ctx.context.session = null;
	return getSessionFromCtx<U, S>(ctx, { disableCookieCache: true });
};

/**
 * The middleware forces the endpoint to require a valid session.
 */
export const sessionMiddleware = createAuthMiddleware(async (ctx) => {
	const session = await getSessionFromCtx(ctx);
	if (!session?.session) {
		throw APIError.from("UNAUTHORIZED", {
			message: "Unauthorized",
			code: "UNAUTHORIZED",
		});
	}
	return {
		session,
	};
});

/**
 * This middleware forces the endpoint to require a valid authoritative session.
 * This should be used for sensitive operations like password changes, account deletion, etc.
 */
export const sensitiveSessionMiddleware = createAuthMiddleware(async (ctx) => {
	const session = await getAuthoritativeSessionFromCtx(ctx);
	if (!session?.session) {
		throw APIError.from("UNAUTHORIZED", {
			message: "Unauthorized",
			code: "UNAUTHORIZED",
		});
	}
	return {
		session,
	};
});

/**
 * This middleware allows you to call the endpoint on the client if session is valid.
 * However, if called on the server, no session is required.
 */
export const requestOnlySessionMiddleware = createAuthMiddleware(
	async (ctx) => {
		const session = await getSessionFromCtx(ctx);
		if (!session?.session && (ctx.request || ctx.headers)) {
			throw APIError.from("UNAUTHORIZED", {
				message: "Unauthorized",
				code: "UNAUTHORIZED",
			});
		}
		return { session };
	},
);

/**
 * This middleware forces the endpoint to require a valid session,
 * as well as making sure the session is fresh before proceeding.
 *
 * Session freshness check will be skipped if the session config's freshAge
 * is set to 0
 */
export const freshSessionMiddleware = createAuthMiddleware(async (ctx) => {
	const session = await getSessionFromCtx(ctx);
	if (!session?.session) {
		throw APIError.from("UNAUTHORIZED", {
			message: "Unauthorized",
			code: "UNAUTHORIZED",
		});
	}
	assertFreshSession(ctx, session.session);
	return {
		session,
	};
});

/**
 * Refuses with `SESSION_NOT_FRESH` when the session signed in longer ago than
 * `session.freshAge`. For an endpoint that wants a fresh session only some of
 * the time (when no password or emailed code stands in for it), where
 * `freshSessionMiddleware` would hold every request.
 *
 * The check is skipped when `freshAge` is 0.
 */
export function assertFreshSession(
	ctx: GenericEndpointContext,
	session: { createdAt: Date | string },
): void {
	const freshAge = ctx.context.sessionConfig.freshAge * 1000;
	if (freshAge === 0) {
		return;
	}
	// The session of a call made through `auth.api.$asUser` is new, but no
	// person signed in to it.
	if (isActorSession(session)) {
		throw APIError.from("FORBIDDEN", BASE_ERROR_CODES.SESSION_NOT_FRESH);
	}
	if (Date.now() - new Date(session.createdAt).getTime() >= freshAge) {
		throw APIError.from("FORBIDDEN", BASE_ERROR_CODES.SESSION_NOT_FRESH);
	}
}
/**
 * user active sessions list
 */
export const listSessions = <Option extends EntroAuthOptions>() =>
	createAuthEndpoint(
		"/list-sessions",
		{
			method: "GET",
			operationId: "listUserSessions",
			use: [freshSessionMiddleware],
			requireHeaders: true,
			metadata: {
				openapi: {
					operationId: "listUserSessions",
					description: "List all active sessions for the user",
					responses: {
						"200": {
							description: "Success",
							content: {
								"application/json": {
									schema: {
										type: "array",
										items: {
											$ref: "#/components/schemas/Session",
										},
									},
								},
							},
						},
					},
				},
			},
		},
		async (ctx) => {
			try {
				const sessions = await ctx.context.internalAdapter.listSessions(
					ctx.context.session.user.id,
					{ onlyActiveSessions: true },
				);
				const activeSessions = sessions.filter((session) => {
					return session.expiresAt > new Date();
				});
				return ctx.json(
					activeSessions.map((session) =>
						parseSessionOutput(ctx.context.options, session),
					) as unknown as Prettify<
						Session<Option["session"], Option["plugins"]>
					>[],
				);
			} catch (e: any) {
				ctx.context.logger.error(e);
				throw ctx.error("INTERNAL_SERVER_ERROR");
			}
		},
	);

/**
 * The token of one of the account's own sessions, found by its id.
 *
 * The id is looked up among the sessions of the account that asks, so naming
 * another account's session finds nothing.
 */
async function tokenOfOwnSession(
	ctx: GenericEndpointContext,
	current: { session: Session; user: User },
	id: string,
): Promise<string | undefined> {
	if (id === current.session.id) {
		return current.session.token;
	}
	const sessions = await ctx.context.internalAdapter.listSessions(
		current.user.id,
	);
	return sessions.find((session) => session.id === id)?.token;
}

/**
 * Where the account is signed in: its active sessions, each named by its id,
 * without the token that would let the caller act as that session. That is
 * why any live session may read it, where `/list-sessions` wants a fresh one.
 * An id from here is what `/revoke-session` takes.
 */
export const listDevices = createAuthEndpoint(
	"/list-devices",
	{
		method: "GET",
		use: [sensitiveSessionMiddleware],
		requireHeaders: true,
		metadata: {
			openapi: {
				operationId: "listUserDevices",
				description:
					"List the active sessions of the user without their tokens",
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "array",
									items: {
										type: "object",
										properties: {
											id: { type: "string" },
											current: {
												type: "boolean",
												description:
													"Whether this is the session that made the request",
											},
											userAgent: { type: "string", nullable: true },
											ipAddress: { type: "string", nullable: true },
											createdAt: { type: "string", format: "date-time" },
											updatedAt: { type: "string", format: "date-time" },
											expiresAt: { type: "string", format: "date-time" },
										},
										required: [
											"id",
											"current",
											"createdAt",
											"updatedAt",
											"expiresAt",
										],
									},
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		const current = ctx.context.session;
		// With no session store there is nothing to list from: the session
		// that asks is the only one the server can see.
		const sessions = isStateful(ctx)
			? await ctx.context.internalAdapter.listSessions(current.user.id, {
					onlyActiveSessions: true,
				})
			: [current.session];
		const now = new Date();
		return ctx.json(
			sessions
				.filter((session) => session.expiresAt > now)
				.map((session) => ({
					id: session.id,
					current: session.token === current.session.token,
					userAgent: session.userAgent ?? null,
					ipAddress: session.ipAddress ?? null,
					createdAt: session.createdAt,
					updatedAt: session.updatedAt,
					expiresAt: session.expiresAt,
				})),
		);
	},
);

/**
 * Renews the session the request came with, once the person behind it has
 * proven who they are again: a new token and a new start, so it is fresh, and
 * the same session, so what was issued in it stays valid. The cookie is set
 * to the new token and the answer carries it.
 *
 * For an endpoint that has just checked a proof (a password, a code). It does
 * not check one itself.
 */
export async function renewProvenSession(ctx: GenericEndpointContext) {
	const current = ctx.context.session;
	const renewed = current
		? await ctx.context.internalAdapter.renewSession(current.session.token)
		: null;
	// Gone since it was read, or an update hook of the application refused.
	if (!current || !renewed) {
		throw APIError.from("UNAUTHORIZED", {
			message: "Unauthorized",
			code: "UNAUTHORIZED",
		});
	}
	await setSessionCookie(ctx, { session: renewed, user: current.user });
	return ctx.json({
		token: renewed.token,
		user: parseUserOutput(ctx.context.options, current.user),
	});
}

/**
 * ### Endpoint
 *
 * POST `/renew-session`
 *
 * Makes the current session fresh again for the account's password, without
 * a second sign-in. An account that signs in with two-factor is refused by
 * that plugin and checks a code instead.
 *
 * **client:**
 * `authClient.renewSession`
 */
export const renewSession = createAuthEndpoint(
	"/renew-session",
	{
		method: "POST",
		body: z.object({
			password: z.string().meta({
				description: "The password of the account that is signed in",
			}),
		}),
		use: [sensitiveSessionMiddleware],
		requireHeaders: true,
		metadata: {
			openapi: {
				operationId: "renewSession",
				description:
					"Renew the current session for the account's password: a new token, and fresh",
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										token: {
											type: "string",
											description: "The session's new token",
										},
										user: { $ref: "#/components/schemas/User" },
									},
									required: ["token", "user"],
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		const account = await ctx.context.internalAdapter.findCredentialAccount(
			ctx.context.session.user.id,
		);
		// Its own account, so saying that it has no password tells it nothing
		// it could not see in its settings.
		if (!account?.password) {
			throw APIError.from(
				"BAD_REQUEST",
				BASE_ERROR_CODES.CREDENTIAL_ACCOUNT_NOT_FOUND,
			);
		}
		await checkPassword(ctx.context.session.user.id, ctx);
		return renewProvenSession(ctx);
	},
);

/**
 * revoke a single session
 */
export const revokeSession = createAuthEndpoint(
	"/revoke-session",
	{
		method: "POST",
		body: z.union([
			z.object({
				token: z.string().meta({
					description: "The token to revoke",
				}),
			}),
			z.object({
				id: z.string().meta({
					description:
						"The id of the session to revoke, as /list-devices gives it",
				}),
			}),
		]),
		use: [sensitiveSessionMiddleware],
		requireHeaders: true,
		metadata: {
			openapi: {
				description: "Revoke a single session, named by its token or its id",
				requestBody: {
					content: {
						"application/json": {
							schema: {
								type: "object",
								properties: {
									token: {
										type: "string",
										description: "The token to revoke",
									},
									id: {
										type: "string",
										description:
											"The id of the session to revoke, as /list-devices gives it",
									},
								},
							},
						},
					},
				},
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										status: {
											type: "boolean",
											description:
												"Indicates if the session was revoked successfully",
										},
									},
									required: ["status"],
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		const token =
			"token" in ctx.body
				? ctx.body.token
				: await tokenOfOwnSession(ctx, ctx.context.session, ctx.body.id);
		// An id that is not one of the account's sessions: already gone, or
		// someone else's. Either way there is nothing to revoke.
		if (!token) {
			return ctx.json({
				status: true,
			});
		}
		const session = await ctx.context.internalAdapter.findSession(token);

		if (session?.session.userId === ctx.context.session.user.id) {
			try {
				await ctx.context.internalAdapter.deleteSession(token);
			} catch (error) {
				ctx.context.logger.error(
					error && typeof error === "object" && "name" in error
						? (error.name as string)
						: "",
					error,
				);
				throw APIError.from("INTERNAL_SERVER_ERROR", {
					message: "Internal Server Error",
					code: "INTERNAL_SERVER_ERROR",
				});
			}
			const remaining = await ctx.context.internalAdapter.findSession(token);
			if (remaining) {
				return ctx.json({
					status: false,
				});
			}
		}
		if (token === ctx.context.session.session.token) {
			deleteSessionCookie(ctx);
		}
		return ctx.json({
			status: true,
		});
	},
);
/**
 * revoke all user sessions
 */
export const revokeSessions = createAuthEndpoint(
	"/revoke-sessions",
	{
		method: "POST",
		use: [sensitiveSessionMiddleware],
		requireHeaders: true,
		metadata: {
			openapi: {
				description: "Revoke all sessions for the user",
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										status: {
											type: "boolean",
											description:
												"Indicates if all sessions were revoked successfully",
										},
									},
									required: ["status"],
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		try {
			await ctx.context.internalAdapter.deleteUserSessions(
				ctx.context.session.user.id,
			);
		} catch (error) {
			ctx.context.logger.error(
				error && typeof error === "object" && "name" in error
					? (error.name as string)
					: "",
				error,
			);
			throw APIError.from("INTERNAL_SERVER_ERROR", {
				message: "Internal Server Error",
				code: "INTERNAL_SERVER_ERROR",
			});
		}
		deleteSessionCookie(ctx);
		return ctx.json({
			status: true,
		});
	},
);

export const revokeOtherSessions = createAuthEndpoint(
	"/revoke-other-sessions",
	{
		method: "POST",
		requireHeaders: true,
		use: [sensitiveSessionMiddleware],
		metadata: {
			openapi: {
				description:
					"Revoke all other sessions for the user except the current one",
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										status: {
											type: "boolean",
											description:
												"Indicates if all other sessions were revoked successfully",
										},
									},
									required: ["status"],
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		const session = ctx.context.session;
		if (!session.user) {
			throw APIError.from("UNAUTHORIZED", {
				message: "Unauthorized",
				code: "UNAUTHORIZED",
			});
		}
		const sessions = await ctx.context.internalAdapter.listSessions(
			session.user.id,
		);
		const activeSessions = sessions.filter((session) => {
			return session.expiresAt > new Date();
		});
		const otherSessions = activeSessions.filter(
			(session) => session.token !== ctx.context.session.session.token,
		);
		await Promise.all(
			otherSessions.map((session) =>
				ctx.context.internalAdapter.deleteSession(session.token),
			),
		);
		return ctx.json({
			status: true,
		});
	},
);
