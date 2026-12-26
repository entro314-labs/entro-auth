import type { EntroAuthPlugin, GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint, createAuthMiddleware } from "@entro-auth/core/api";
import { defineRequestState } from "@entro-auth/core/context";
import type { Session } from "@entro-auth/core/db";
import { APIError, EntroAuthError } from "@entro-auth/core/error";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { safeJSONParse } from "@entro-auth/core/utils/json";
import {
	createSessionStore,
	expireCookie,
	getSignedCookie,
	setCookieCache,
} from "entro-auth/cookies";
import {
	deriveEncryptionKey,
	generateRandomString,
	symmetricDecrypt,
	symmetricEncrypt,
} from "entro-auth/crypto";
import { mergeSchema } from "entro-auth/db";
import type { InferOptionSchema } from "entro-auth/types";
import { DBSC_ERROR_CODES } from "./error-codes";
import {
	CHALLENGE_HEADER,
	parseStoredPublicKey,
	REGISTRATION_HEADER,
	RESPONSE_HEADER,
	readHeaderString,
	SESSION_ID_HEADER,
	serializeChallengeHeader,
	serializeCookieAttributes,
	serializeRegistrationHeader,
	toRefreshInitiators,
	verifyRefreshProof,
	verifyRegistrationProof,
} from "./protocol";
import { schema } from "./schema";
import { PACKAGE_VERSION } from "./version";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		dbsc: {
			creator: typeof dbsc;
		};
	}
}

export { DBSC_ERROR_CODES } from "./error-codes";

export interface DbscOptions {
	/**
	 * How long a bound cookie stays valid, in seconds. Chrome replaces it with
	 * a freshly signed one about two minutes before it expires, so this is
	 * also the longest a stolen bound cookie keeps working.
	 *
	 * Must be at least 300: shorter values make Chrome sign on almost every
	 * request and run out of its signing quota.
	 *
	 * @default 600
	 */
	boundCookieMaxAge?: number | undefined;
	/**
	 * Custom schema for the plugin's session field.
	 */
	schema?: InferOptionSchema<typeof schema> | undefined;
}

const DEFAULT_BOUND_COOKIE_MAX_AGE = 600;
const MIN_BOUND_COOKIE_MAX_AGE = 300;
/** How long a sign-in may wait for the browser to register its key. */
const REGISTRATION_WINDOW_SECONDS = 5 * 60;
/** How long a refresh challenge stays valid. */
const CHALLENGE_TTL_SECONDS = 5 * 60;

const BOUND_COOKIE_VALUE_PREFIX = "dbsc:";
const REGISTER_PATH = "/dbsc/register";
const REFRESH_PATH = "/dbsc/refresh";

/** Chrome calls these endpoints directly; they are not part of the client API. */
const PROTOCOL_ENDPOINT_OPTIONS = {
	method: "POST",
	disableBody: true,
	requireHeaders: true,
	metadata: { scope: "server" },
} as const;

const registrationIdentifier = (challenge: string) =>
	`dbsc-registration:${challenge}`;
const challengeIdentifier = (challenge: string) =>
	`dbsc-challenge:${challenge}`;

/** Covers clock skew between instances and requests in flight. */
const STALE_COPY_MARGIN_SECONDS = 60;

/**
 * How long after a session is created a cookie-cache copy made before its
 * registration can still be valid. Without "remember me", core signs cache
 * copies for at least 5 minutes, whatever the cookie's own max age.
 */
function staleCopyWindowMs(ctx: GenericEndpointContext) {
	const cacheLifetime = Math.max(
		ctx.context.authCookies.sessionData.attributes.maxAge ?? 0,
		5 * 60,
	);
	return (
		(REGISTRATION_WINDOW_SECONDS + cacheLifetime + STALE_COPY_MARGIN_SECONDS) *
		1000
	);
}

function authPath(ctx: GenericEndpointContext, path: string) {
	return `${new URL(ctx.context.baseURL).pathname.replace(/\/$/, "")}${path}`;
}

/** Tokens of the sessions created while handling the current request. */
const createdSessionTokens = defineRequestState<Set<string>>(() => new Set());

/**
 * New tokens of the sessions renewed while handling the current request.
 * `internalAdapter.renewSession` is the only session update that sets a token.
 */
const renewedSessionTokens = defineRequestState<Set<string>>(() => new Set());

/** What the encrypted `session_identifier` names. */
interface IdentifiedSession {
	token: string;
	userId: string;
	sessionId: string;
}

function identifierKey(ctx: GenericEndpointContext) {
	return deriveEncryptionKey(
		ctx.context.secretConfig,
		"dbsc:session-identifier",
	);
}

/**
 * The `session_identifier` Chrome sends with every refresh. It is encrypted, so
 * a refresh needs no cookie, and it names the session's token, user and id:
 * renewing a session gives it a new token but keeps its id, and Chrome keeps
 * the identifier it got at registration for the life of the bound session.
 */
async function createSessionIdentifier(
	ctx: GenericEndpointContext,
	session: Session,
) {
	const payload: IdentifiedSession = {
		token: session.token,
		userId: session.userId,
		sessionId: session.id,
	};
	return symmetricEncrypt({
		key: identifierKey(ctx),
		data: JSON.stringify(payload),
	});
}

async function readSessionIdentifier(
	ctx: GenericEndpointContext,
	sessionIdentifier: string,
): Promise<IdentifiedSession | null> {
	const decrypted = await symmetricDecrypt({
		key: identifierKey(ctx),
		data: sessionIdentifier,
	}).catch(() => null);
	const parsed = decrypted
		? safeJSONParse<Partial<IdentifiedSession>>(decrypted)
		: null;
	if (
		typeof parsed?.token !== "string" ||
		typeof parsed.userId !== "string" ||
		typeof parsed.sessionId !== "string"
	) {
		return null;
	}
	return {
		token: parsed.token,
		userId: parsed.userId,
		sessionId: parsed.sessionId,
	};
}

/**
 * Finds the session a refresh names: by its token, or, once the session was
 * renewed and its token changed, among the user's sessions by its id.
 */
async function findIdentifiedSession(
	ctx: GenericEndpointContext,
	identified: IdentifiedSession,
): Promise<(Session & { dbscPublicKey?: unknown }) | null> {
	const byToken = await ctx.context.internalAdapter.findSession(
		identified.token,
	);
	if (byToken) return byToken.session;
	const sessions = await ctx.context.internalAdapter.listSessions(
		identified.userId,
		{ onlyActiveSessions: true },
	);
	return sessions.find((s) => s.id === identified.sessionId) ?? null;
}

/**
 * Binds sessions to a key held in the device's secure hardware, using
 * Device Bound Session Credentials. Once the browser registers a key, the
 * session is accepted only together with a short-lived bound cookie that the
 * browser renews by signing a challenge, so a copied session cookie stops
 * working on another device.
 *
 * Browsers without support keep working with ordinary sessions.
 */
export const dbsc = (options?: DbscOptions | undefined) => {
	const boundCookieMaxAge =
		options?.boundCookieMaxAge ?? DEFAULT_BOUND_COOKIE_MAX_AGE;
	if (
		!Number.isFinite(boundCookieMaxAge) ||
		boundCookieMaxAge < MIN_BOUND_COOKIE_MAX_AGE
	) {
		throw new EntroAuthError(
			`dbsc: boundCookieMaxAge must be at least ${MIN_BOUND_COOKIE_MAX_AGE} seconds.`,
		);
	}

	function boundCookie(ctx: GenericEndpointContext, sessionId: string) {
		return ctx.context.createAuthCookie(`dbsc_${sessionId}`, {
			maxAge: boundCookieMaxAge,
		});
	}

	async function hasValidBoundCookie(
		ctx: GenericEndpointContext,
		sessionId: string,
	) {
		const value = await getSignedCookie(ctx, boundCookie(ctx, sessionId).name);
		if (
			typeof value !== "string" ||
			!value.startsWith(BOUND_COOKIE_VALUE_PREFIX)
		) {
			return false;
		}
		const separator = value.lastIndexOf(":");
		const boundSessionId = value.slice(
			BOUND_COOKIE_VALUE_PREFIX.length,
			separator,
		);
		const expiresAt = Number(value.slice(separator + 1));
		return boundSessionId === sessionId && expiresAt > Date.now();
	}

	async function setBoundCookie(
		ctx: GenericEndpointContext,
		sessionId: string,
	) {
		const cookie = boundCookie(ctx, sessionId);
		const expiresAt = Date.now() + boundCookieMaxAge * 1000;
		await ctx.setSignedCookie(
			cookie.name,
			`${BOUND_COOKIE_VALUE_PREFIX}${sessionId}:${expiresAt}`,
			ctx.context.secret,
			cookie.attributes,
		);
		return cookie;
	}

	/** Stores a single-use challenge whose row holds `value`. */
	async function issueChallenge(
		ctx: GenericEndpointContext,
		toIdentifier: (challenge: string) => string,
		value: string,
		ttlSeconds: number,
	) {
		const challenge = generateRandomString(32);
		await ctx.context.internalAdapter.createVerificationValue({
			identifier: toIdentifier(challenge),
			value,
			expiresAt: new Date(Date.now() + ttlSeconds * 1000),
		});
		return challenge;
	}

	async function sessionInstructions(
		ctx: GenericEndpointContext,
		session: Session,
		sessionIdentifier: string,
	) {
		const cookie = await setBoundCookie(ctx, session.id);
		// Chrome keeps this challenge for its next refresh, which then needs a
		// single request instead of a request that is answered with a challenge.
		const nextChallenge = await issueChallenge(
			ctx,
			challengeIdentifier,
			session.id,
			boundCookieMaxAge,
		);
		ctx.setHeader(
			CHALLENGE_HEADER,
			serializeChallengeHeader({
				challenge: nextChallenge,
				sessionIdentifier,
			}),
		);
		ctx.setHeader("cache-control", "no-store");
		return ctx.json({
			session_identifier: sessionIdentifier,
			// Relative, so refreshes stay on the origin that registered.
			refresh_url: authPath(ctx, REFRESH_PATH),
			scope: { include_site: false },
			credentials: [
				{
					type: "cookie",
					name: cookie.name,
					attributes: serializeCookieAttributes(cookie.name, cookie.attributes),
				},
			],
			allowed_refresh_initiators: toRefreshInitiators(
				ctx.context.trustedOrigins,
				new URL(ctx.context.baseURL).origin,
			),
		});
	}

	async function requestProof(
		ctx: GenericEndpointContext,
		sessionId: string,
		sessionIdentifier: string,
	) {
		const challenge = await issueChallenge(
			ctx,
			challengeIdentifier,
			sessionId,
			CHALLENGE_TTL_SECONDS,
		);
		return new Response(null, {
			status: 403,
			headers: {
				[CHALLENGE_HEADER]: serializeChallengeHeader({
					challenge,
					sessionIdentifier,
				}),
				"cache-control": "no-store",
			},
		});
	}

	function offerRegistration(ctx: GenericEndpointContext, challenge: string) {
		ctx.setHeader(
			REGISTRATION_HEADER,
			serializeRegistrationHeader({
				path: authPath(ctx, REGISTER_PATH),
				challenge,
			}),
		);
	}

	return {
		id: "dbsc",
		version: PACKAGE_VERSION,
		init(ctx) {
			const advanced = ctx.options.advanced;
			if (!ctx.options.database && !ctx.options.secondaryStorage) {
				throw new EntroAuthError(
					"dbsc: a database or secondary storage is required, because device keys are stored with the session.",
				);
			}
			if (advanced?.crossSubDomainCookies?.enabled) {
				throw new EntroAuthError(
					"dbsc: crossSubDomainCookies is not supported yet.",
				);
			}
			if (advanced?.defaultCookieAttributes?.partitioned) {
				throw new EntroAuthError(
					"dbsc: partitioned cookies cannot be device-bound.",
				);
			}
			return {
				options: {
					databaseHooks: {
						session: {
							create: {
								async after(session) {
									const tokens = await createdSessionTokens
										.get()
										.catch(() => null);
									tokens?.add(session.token);
								},
							},
							update: {
								async before(session) {
									if (typeof session.token !== "string") return;
									const tokens = await renewedSessionTokens
										.get()
										.catch(() => null);
									tokens?.add(session.token);
								},
							},
						},
					},
				},
			};
		},
		schema: mergeSchema(schema, options?.schema),
		async validateSession({ session }, ctx) {
			// A cookie-cache copy made before registration lacks the key, and only
			// a session's first minutes can register. Until every such copy has
			// expired, read the binding from storage instead of trusting the copy.
			if (
				session.dbscPublicKey == null &&
				ctx.context.options.session?.cookieCache?.enabled &&
				new Date(session.createdAt).getTime() >
					Date.now() - staleCopyWindowMs(ctx)
			) {
				const stored = await ctx.context.internalAdapter.findSession(
					session.token,
				);
				if (stored?.session.dbscPublicKey == null) return !!stored;
				// Drop the stale copy, every chunk of it, so the next lookup reads
				// the bound session. A read that asked for no refresh leaves it.
				if (ctx.query?.disableRefresh) return false;
				const cacheStore = createSessionStore(
					ctx.context.authCookies.sessionData.name,
					ctx.context.authCookies.sessionData.attributes,
					ctx,
				);
				cacheStore.setCookies(cacheStore.clean());
				return false;
			}
			if (session.dbscPublicKey == null) return true;
			if (await hasValidBoundCookie(ctx, session.id)) return true;
			ctx.context.logger.debug(
				"dbsc: rejected a bound session without a valid bound cookie",
				{ sessionId: session.id },
			);
			return false;
		},
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * POST `/dbsc/register`
			 *
			 * Called by the browser, not by app code, to register the device key
			 * for a session it was offered registration for.
			 */
			registerDeviceBoundSession: createAuthEndpoint(
				REGISTER_PATH,
				PROTOCOL_ENDPOINT_OPTIONS,
				async (ctx) => {
					const invalid = () =>
						APIError.from("BAD_REQUEST", DBSC_ERROR_CODES.INVALID_REGISTRATION);
					const proof = readHeaderString(ctx.headers.get(RESPONSE_HEADER));
					const registration = proof && (await verifyRegistrationProof(proof));
					if (!registration) throw invalid();
					const offer =
						await ctx.context.internalAdapter.consumeVerificationValue(
							registrationIdentifier(registration.jti),
						);
					if (!offer) throw invalid();
					const { bearer } = ctx.context.sessionCookieRecord ?? {};
					if (offer.value === bearer?.sessionToken) throw invalid();
					const found = await ctx.context.internalAdapter.findSession(
						offer.value,
					);
					if (
						!found ||
						found.session.expiresAt < new Date() ||
						// validateSession relies on registration ending with this window.
						found.session.createdAt.getTime() <
							Date.now() - REGISTRATION_WINDOW_SECONDS * 1000
					) {
						throw invalid();
					}
					if (found.session.dbscPublicKey != null) {
						throw APIError.from(
							"BAD_REQUEST",
							DBSC_ERROR_CODES.SESSION_ALREADY_BOUND,
						);
					}
					const session: (Session & { dbscPublicKey?: unknown }) | null =
						await ctx.context.internalAdapter.updateSession(
							found.session.token,
							{ dbscPublicKey: JSON.stringify(registration.publicKey) },
						);
					// Never report a registration whose key was not saved.
					if (!session?.dbscPublicKey) throw invalid();
					const dontRememberMe = await getSignedCookie(
						ctx,
						ctx.context.authCookies.dontRememberToken.name,
					);
					// Replace a cached copy that predates the key.
					await setCookieCache(
						ctx,
						{ session, user: found.user },
						!!dontRememberMe,
					);
					return sessionInstructions(
						ctx,
						session,
						await createSessionIdentifier(ctx, session),
					);
				},
			),
			/**
			 * ### Endpoint
			 *
			 * POST `/dbsc/refresh`
			 *
			 * Called by the browser, not by app code, to renew the bound cookie
			 * by signing a challenge with the device key.
			 */
			refreshDeviceBoundSession: createAuthEndpoint(
				REFRESH_PATH,
				PROTOCOL_ENDPOINT_OPTIONS,
				async (ctx) => {
					const sessionIdentifier = readHeaderString(
						ctx.headers.get(SESSION_ID_HEADER),
					);
					if (!sessionIdentifier) {
						throw APIError.fromStatus("BAD_REQUEST");
					}
					const identified = await readSessionIdentifier(
						ctx,
						sessionIdentifier,
					);
					const found = identified
						? await findIdentifiedSession(ctx, identified)
						: null;
					const publicKey = parseStoredPublicKey(found?.dbscPublicKey);
					if (!found || !publicKey || found.expiresAt < new Date()) {
						ctx.context.logger.debug(
							"dbsc: ended the browser's bound session",
							{
								sessionId: found?.id,
								// An id that no longer decrypts usually means the secret was rotated.
								reason: !identified
									? "unreadable-id"
									: !found
										? "not-found"
										: !publicKey
											? "not-bound"
											: "expired",
							},
						);
						// Ends the browser's session; Chrome checks the id first.
						return ctx.json({
							session_identifier: sessionIdentifier,
							continue: false,
						});
					}
					const proof = readHeaderString(ctx.headers.get(RESPONSE_HEADER));
					const challenge = proof
						? await verifyRefreshProof(proof, publicKey)
						: null;
					const issued = challenge
						? await ctx.context.internalAdapter.consumeVerificationValue(
								challengeIdentifier(challenge),
							)
						: null;
					if (issued?.value !== found.id) {
						// Any other 4xx would make Chrome end the session.
						return requestProof(ctx, found.id, sessionIdentifier);
					}
					return sessionInstructions(ctx, found, sessionIdentifier);
				},
			),
		},
		hooks: {
			after: [
				{
					matcher: (context) => !context.path?.startsWith("/dbsc/"),
					handler: createAuthMiddleware(async (ctx) => {
						const fetchSite = ctx.headers?.get("sec-fetch-site");
						// Requests without it do not come from a browser.
						if (!fetchSite) return;
						const returned = ctx.context.returned;
						const canOfferHere =
							!!ctx.request &&
							(fetchSite === "same-origin" || fetchSite === "same-site") &&
							!(isAPIError(returned) && returned.status === "FOUND");
						const pendingCookie = ctx.context.createAuthCookie(
							"dbsc_registration",
							{ maxAge: REGISTRATION_WINDOW_SECONDS },
						);

						// The client of a bearer token may have no place for a bound
						// cookie, and the browser it runs in may be signed in as somebody
						// else: its session is not bound.
						const bearer = ctx.context.sessionCookieRecord?.bearer;
						const newSession = ctx.context.newSession?.session;
						// A sign-in, or a renewal: the person just proved who they are
						// with a password or a code. An offer made before a renewal names
						// the old token and dies with it, so a copy of it, or of the old
						// cookie, cannot bind the renewed session.
						const canBind =
							!!newSession &&
							newSession.id !== bearer?.sessionId &&
							newSession.dbscPublicKey == null &&
							!newSession.impersonatedBy &&
							((await createdSessionTokens.get()).has(newSession.token) ||
								(await renewedSessionTokens.get()).has(newSession.token));
						if (canBind) {
							const challenge = await issueChallenge(
								ctx,
								registrationIdentifier,
								newSession.token,
								REGISTRATION_WINDOW_SECONDS,
							);
							if (canOfferHere) {
								offerRegistration(ctx, challenge);
								return;
							}
							// Redirects and server-side sign-ins cannot carry the offer to
							// the browser; the next same-site request picks it up.
							await ctx.setSignedCookie(
								pendingCookie.name,
								challenge,
								ctx.context.secret,
								pendingCookie.attributes,
							);
							return;
						}

						if (!canOfferHere) return;
						// A read that asked for no refresh sets no cookie, so the offer
						// waits for the next request.
						if (ctx.path === "/get-session" && ctx.query?.disableRefresh) {
							return;
						}
						// So it does with a bearer token: the offer is for the session of
						// the browser's cookies.
						if (bearer?.sessionId) return;
						const pending = await getSignedCookie(ctx, pendingCookie.name);
						if (!pending) return;
						offerRegistration(ctx, pending);
						expireCookie(ctx, pendingCookie);
					}),
				},
			],
		},
		rateLimit: [
			{
				pathMatcher: (path) => path.startsWith("/dbsc/"),
				window: 60,
				max: 120,
			},
		],
		$ERROR_CODES: DBSC_ERROR_CODES,
		options,
	} satisfies EntroAuthPlugin;
};
