import type { CookieOptions } from "@entro-auth/call";
import type {
	Awaitable,
	CookieCachePayload,
	EntroAuthCookie,
	EntroAuthCookies,
	EntroAuthOptions,
	GenericEndpointContext,
	SecretConfig,
} from "@entro-auth/core";
import { env, isProduction } from "@entro-auth/core/env";
import { EntroAuthError } from "@entro-auth/core/error";
import { base64Url } from "@entro-auth/core/utils/base64";
import { binary } from "@entro-auth/core/utils/binary";
import { filterOutputFields } from "@entro-auth/core/utils/db";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { safeJSONParse } from "@entro-auth/core/utils/json";
import {
	getVerificationSecrets,
	verifyWithSecrets,
} from "@entro-auth/core/utils/secrets";
import type { JSONWebKeySet, JWTPayload } from "jose";
import { isSessionOutsideStore } from "../api/state/session-source";
import { buildSecretConfig, parseSecretsEnv } from "../context/secret-utils";
import { hasServerAccountStore } from "../context/store-capabilities";
import { makeSignature } from "../crypto";
import {
	signJWT as signSecretJWT,
	symmetricDecodeJWT,
	symmetricEncodeJWT,
	verifyJWT as verifySecretJWT,
} from "../crypto/jwt";
import { parseUserOutput } from "../db/schema";
import type { Session, User } from "../types";
import { isActorSession } from "../utils/actor-session";
import {
	capSessionExpiresAt,
	getDate,
	getSessionExpiryLimit,
} from "../utils/date";
import { isPromise } from "../utils/is-promise";
import { sec } from "../utils/time";
import {
	getHostFromSource,
	getProtocolFromSource,
	isDynamicBaseURLConfig,
	isRequestLike,
} from "../utils/url";
import { parseCompactCookieCache, parseCookieCachePayload } from "./cache";
import {
	parseCookies,
	SECURE_COOKIE_PREFIX,
	splitSetCookieHeader,
} from "./cookie-utils";
import { verifySessionCookieJwtWithJwks } from "./jwt";
import {
	createAccountStore,
	createSessionStore,
	parseCookieChunkIndex,
	readAccountCookie,
	setAccountCookie,
} from "./session-store";

/**
 * Whether `Secure` and the `__Secure-` prefix have to be decided per request
 * instead of once when the instance is created.
 *
 * True for `advanced.useSecureCookies: "auto"` and for the function form.
 */
export function isPerRequestSecureCookies(options: EntroAuthOptions) {
	const configured = options.advanced?.useSecureCookies;
	return configured === "auto" || typeof configured === "function";
}

/**
 * The `Secure` decision taken when no request is being answered: the dynamic
 * config's own protocol, then `baseURL`'s scheme, then `isProduction`.
 */
function getStaticSecureCookies(options: EntroAuthOptions): boolean {
	const configured = options.advanced?.useSecureCookies;
	if (typeof configured === "boolean") return configured;
	const baseURLString =
		typeof options.baseURL === "string" ? options.baseURL : undefined;
	const dynamicProtocol =
		typeof options.baseURL === "object" && options.baseURL !== null
			? options.baseURL.protocol
			: undefined;
	if (dynamicProtocol === "https") return true;
	if (dynamicProtocol === "http") return false;
	if (baseURLString) return baseURLString.startsWith("https://");
	return isProduction;
}

/**
 * A hostname or IP the `Request` constructor accepts: a bracketed IPv6
 * address, a dotted-decimal IPv4 address whose octets are in range, or a DNS
 * name of ordinary labels.
 */
function isSaneHostname(hostname: string): boolean {
	if (!hostname || hostname.length > 253) return false;
	if (hostname.startsWith("[")) {
		return /^\[[0-9a-fA-F:.]+\]$/.test(hostname);
	}
	if (/^\d+(\.\d+){3}$/.test(hostname)) {
		return hostname.split(".").every((octet) => Number(octet) <= 255);
	}
	return /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$/.test(
		hostname,
	);
}

/**
 * The URL for a headers-only call, or `undefined` when the header's host is
 * not one the `Request` constructor accepts, such as `example.com:99999` or
 * `999.999.999.999`. Callers fall back to the configured `baseURL`.
 */
function buildRequestURL(protocol: string, host: string): string | undefined {
	const match = /^(\[[^\]]+\]|[^:]+)(?::(\d+))?$/.exec(host);
	if (!match) return undefined;
	const hostname = match[1] as string;
	const port = match[2];
	if (!isSaneHostname(hostname)) return undefined;
	if (port !== undefined && (Number(port) < 1 || Number(port) > 65535)) {
		return undefined;
	}
	try {
		return new URL(
			`${protocol}://${hostname}${port ? `:${port}` : ""}/`,
		).toString();
	} catch {
		return undefined;
	}
}

function getFallbackRequestURL(options: EntroAuthOptions): string {
	return typeof options.baseURL === "string"
		? options.baseURL
		: "http://localhost";
}

/**
 * A `Request` for a call that only brought headers, built from the same host
 * and proxy headers the rest of the request pipeline reads.
 */
function requestFromSource(
	options: EntroAuthOptions,
	source: Request | Headers,
): Request {
	if (isRequestLike(source)) {
		return source;
	}
	// Build the URL from the headers themselves, the way the rest of the
	// request pipeline reads them: `getBaseURL` takes a Request, so a
	// headers-only call would otherwise fall back to the configured baseURL
	// and hand the callback the wrong scheme and host.
	const trustedProxyHeaders = options.advanced?.trustedProxyHeaders;
	const dynamicProtocol =
		typeof options.baseURL === "object" && options.baseURL !== null
			? options.baseURL.protocol
			: undefined;
	const protocol = getProtocolFromSource(
		source,
		dynamicProtocol,
		trustedProxyHeaders,
	);
	const host = getHostFromSource(source, trustedProxyHeaders) ?? "localhost";
	const url = buildRequestURL(protocol, host) ?? getFallbackRequestURL(options);
	try {
		return new Request(url, { headers: source });
	} catch {
		// A header value must never throw inside the cookie path.
		return new Request(getFallbackRequestURL(options), { headers: source });
	}
}

/**
 * The `Secure` decision for one call, or `undefined` when the option does not
 * ask for a per-request decision or the call brought no request or headers.
 *
 * Callers resolve it once per call and hand the boolean to the cookie
 * builders, so a function form runs exactly once per call instead of once per
 * cookie built.
 */
export function resolvePerRequestSecureCookies(
	options: EntroAuthOptions,
	source: Request | Headers | undefined,
): boolean | undefined {
	if (!isPerRequestSecureCookies(options) || !source) {
		return undefined;
	}
	const configured = options.advanced?.useSecureCookies;
	if (configured === "auto") {
		const dynamicProtocol =
			typeof options.baseURL === "object" && options.baseURL !== null
				? options.baseURL.protocol
				: undefined;
		return (
			getProtocolFromSource(
				source,
				dynamicProtocol,
				options.advanced?.trustedProxyHeaders,
			) === "https"
		);
	}
	if (typeof configured === "function") {
		return configured(requestFromSource(options, source));
	}
	return undefined;
}

export function createCookieGetter(
	options: EntroAuthOptions,
	source?: Request | Headers | undefined,
) {
	const baseURLString =
		typeof options.baseURL === "string" ? options.baseURL : undefined;

	const secure =
		resolvePerRequestSecureCookies(options, source) ??
		getStaticSecureCookies(options);
	const secureCookiePrefix = secure ? SECURE_COOKIE_PREFIX : "";
	const crossSubdomainEnabled =
		!!options.advanced?.crossSubDomainCookies?.enabled;
	const domain = crossSubdomainEnabled
		? options.advanced?.crossSubDomainCookies?.domain ||
			(baseURLString ? new URL(baseURLString).hostname : undefined)
		: undefined;
	if (
		crossSubdomainEnabled &&
		!domain &&
		!isDynamicBaseURLConfig(options.baseURL)
	) {
		throw new EntroAuthError(
			"baseURL is required when crossSubdomainCookies are enabled.",
		);
	}
	function createCookie(
		cookieName: string,
		overrideAttributes: Partial<CookieOptions> = {},
	) {
		const prefix = options.advanced?.cookiePrefix || "entro-auth";
		const name =
			options.advanced?.cookies?.[cookieName]?.name ||
			`${prefix}.${cookieName}`;
		const attributes =
			options.advanced?.cookies?.[cookieName]?.attributes ?? {};

		return {
			name: `${secureCookiePrefix}${name}`,
			attributes: {
				secure: !!secureCookiePrefix,
				sameSite: "lax",
				path: "/",
				httpOnly: true,
				...(crossSubdomainEnabled ? { domain } : {}),
				...options.advanced?.defaultCookieAttributes,
				...overrideAttributes,
				...attributes,
			},
		} satisfies EntroAuthCookie;
	}
	return createCookie;
}

export function getCookies(
	options: EntroAuthOptions,
	source?: Request | Headers | undefined,
) {
	const createCookie = createCookieGetter(options, source);
	const sessionMaxAge = options.session?.expiresIn || sec("7d");
	const sessionToken = createCookie("session_token", {
		maxAge: sessionMaxAge,
	});
	const sessionData = createCookie("session_data", {
		maxAge: options.session?.cookieCache?.maxAge || 60 * 5,
	});
	const accountData = createCookie("account_data", {
		maxAge: options.session?.cookieCache?.maxAge || 60 * 5,
	});
	const dontRememberToken = createCookie("dont_remember");
	return {
		sessionToken: {
			name: sessionToken.name,
			attributes: sessionToken.attributes,
		},
		/**
		 * This cookie is used to store the session data in the cookie
		 * This is useful for when you want to cache the session in the cookie
		 */
		sessionData: {
			name: sessionData.name,
			attributes: sessionData.attributes,
		},
		dontRememberToken: {
			name: dontRememberToken.name,
			attributes: dontRememberToken.attributes,
		},
		accountData: {
			name: accountData.name,
			attributes: accountData.attributes,
		},
	};
}

/** What reading a signed cookie takes from an endpoint's or a hook's context. */
type SignedCookieContext = Pick<
	GenericEndpointContext,
	"context" | "getSignedCookie"
>;

/** A signed value that was accepted, and whether the current secret signed it. */
type Verified<T> = T & { current: boolean };

type DecodedCookieCache = Verified<{
	session: CookieCachePayload;
	expiresAt: number;
}>;

/**
 * {@link getSignedCookie}, with whether the current secret signed the cookie.
 *
 * @internal
 */
export async function readSignedCookie(
	ctx: SignedCookieContext,
	name: string,
): Promise<Verified<{ value: string }> | false | null> {
	let unsigned = false;
	const verified = await verifyWithSecrets(
		ctx.context.secretConfig,
		async (secret) => {
			const value = await ctx.getSignedCookie(name, secret);
			unsigned = value === null;
			return value;
		},
	);
	return verified ?? (unsigned ? null : false);
}

/**
 * Reads a signed cookie, accepting the signature of any configured secret, so
 * the cookie keeps working after a new secret is added.
 * `ctx.getSignedCookie(name, ctx.context.secret)` accepts the current one only.
 *
 * @returns The cookie's value, `false` when no configured secret signed it, or
 * `null` when it is missing or malformed.
 */
export async function getSignedCookie(
	ctx: SignedCookieContext,
	name: string,
): Promise<string | false | null> {
	const cookie = await readSignedCookie(ctx, name);
	return cookie && cookie.value;
}

/**
 * Whether this is the session of the bearer token the request came with. Such
 * a client keeps the token, and session cookies it may have sent are another
 * session's, so this one is not written to a cookie.
 */
function isBearerSession(
	ctx: GenericEndpointContext,
	session: { id: string },
): boolean {
	const bearer = ctx.context.sessionCookieRecord?.bearer;
	return !!bearer?.sessionId && bearer.sessionId === session.id;
}

/**
 * Has the bearer plugin hand on the session's token, signed with the current
 * secret, when it is the {@link isBearerSession bearer token's session}. A
 * session that a sign-in made, or that the endpoint switched to, is not.
 *
 * @returns Whether it does, in which case no session cookie is to be set.
 *
 * @internal
 */
export async function handSessionToBearer(
	ctx: GenericEndpointContext,
	session: { id: string; token: string },
): Promise<boolean> {
	const bearer = ctx.context.sessionCookieRecord?.bearer;
	if (!bearer || !isBearerSession(ctx, session)) return false;
	const { token } = session;
	bearer.handedOn = `${token}.${await makeSignature(token, ctx.context.secret)}`;
	ctx.context.logger.debug(
		"No session cookie was set: the request came with the session's bearer token, which the set-auth-token header hands on.",
	);
	return true;
}

export async function setCookieCache(
	ctx: GenericEndpointContext,
	session: {
		session: Session & Record<string, unknown>;
		user: User;
	},
	dontRememberMe: boolean,
) {
	if (!ctx.context.options.session?.cookieCache?.enabled) {
		return;
	}
	// The session of a call made through `auth.api.$asUser` lives for that
	// call only, and no person signed in to it: it never goes into a cookie.
	if (isActorSession(session.session)) {
		return;
	}
	// Neither does a session a plugin made without a row in the session store:
	// an API key's session has the key itself as its token.
	if (await isSessionOutsideStore(session.session.token)) {
		return;
	}
	if (isBearerSession(ctx, session.session)) {
		// An account cookie beside another session's cookie is the browser's,
		// and ends with that session.
		if (!ctx.context.sessionCookieRecord?.bearer?.besideCookie) {
			await keepAccountCookie(ctx, session);
		}
		return;
	}

	const filteredSession = filterOutputFields(
		session.session,
		ctx.context.options.session?.additionalFields,
	);

	const filteredUser = parseUserOutput(ctx.context.options, session.user);

	const versionConfig = ctx.context.options.session?.cookieCache?.version;
	let version = "1";
	if (versionConfig) {
		if (typeof versionConfig === "string") {
			version = versionConfig;
		} else if (typeof versionConfig === "function") {
			const result = versionConfig(session.session, session.user);
			version = isPromise(result) ? await result : result;
		}
	}

	const claims = await ctx.context.options.session?.cookieCache?.claims?.(
		session.session,
		session.user,
		ctx,
	);

	const sessionData = {
		session: filteredSession,
		user: filteredUser,
		updatedAt: Date.now(),
		version,
		...(claims ? { claims } : {}),
	} satisfies CookieCachePayload;

	// A browser-session cookie drops `Max-Age`, but its payload keeps the
	// configured lifetime, which bounds how long a revoked session is served.
	const configuredMaxAge =
		ctx.context.authCookies.sessionData.attributes.maxAge;
	await writeCookieCache(ctx, sessionData, configuredMaxAge, dontRememberMe);

	await keepAccountCookie(ctx, session);
}

/**
 * Keeps the account cookie in sync with the session, unless this response
 * already set a fresh one that the stale request copy would downgrade or
 * expire.
 */
async function keepAccountCookie(
	ctx: GenericEndpointContext,
	session: {
		session: Session & Record<string, unknown>;
		user: User;
	},
) {
	if (
		ctx.context.options.account?.storeAccountCookie &&
		!hasPendingSetCookie(ctx, ctx.context.authCookies.accountData.name)
	) {
		const cookie = await readAccountCookieOf(
			ctx,
			session.user.id,
			isBearerSession(ctx, session.session),
		);
		if (cookie) {
			await setAccountCookie(ctx, cookie.account, session.session.expiresAt);
		}
	}
}

/**
 * Signs the cookie cache with the current secret and sets its cookie, both for
 * `maxAge` seconds. The cookie of a session that is not to be remembered ends
 * with the browser session instead.
 */
async function writeCookieCache(
	ctx: GenericEndpointContext,
	sessionData: CookieCachePayload,
	maxAge: number | undefined,
	dontRememberMe: boolean,
) {
	const options = {
		...ctx.context.authCookies.sessionData.attributes,
		maxAge: dontRememberMe ? undefined : maxAge,
	};
	const expiresAtDate = getDate(maxAge || 60, "sec").getTime();
	const strategy =
		ctx.context.options.session?.cookieCache?.strategy || "compact";

	let data: string;

	if (strategy === "jwe") {
		// Use JWE strategy (JSON Web Encryption) with A256CBC-HS512 + HKDF
		data = await symmetricEncodeJWT(
			sessionData,
			ctx.context.secretConfig,
			"entro-auth-session",
			maxAge || 60 * 5,
		);
	} else if (strategy === "jwt") {
		const cookieCacheSigner = ctx.context.sessionConfig.cookieCacheSigner;
		data = cookieCacheSigner
			? await cookieCacheSigner.sign(ctx, sessionData, maxAge || 60 * 5)
			: await signSecretJWT(sessionData, ctx.context.secret, maxAge || 60 * 5);
	} else {
		// Use compact strategy (base64url + HMAC, no JWT spec overhead)
		// Also handles legacy "base64-hmac" for backward compatibility
		data = base64Url.encode(
			JSON.stringify({
				session: sessionData,
				expiresAt: expiresAtDate,
				signature: await createHMAC("SHA-256", "base64urlnopad").sign(
					ctx.context.secret,
					JSON.stringify({
						...sessionData,
						expiresAt: expiresAtDate,
					}),
				),
			}),
			{
				padding: false,
			},
		);
	}

	const sessionStore = createSessionStore(
		ctx.context.authCookies.sessionData.name,
		options,
		ctx,
	);
	sessionStore.setCookies(sessionStore.chunk(data, options));
}

/**
 * Holds a cookie cache made with an earlier secret to what a new one would
 * get: `cookieCache.maxAge` for itself and `session.expiresIn` for its session.
 * Whoever knows that secret may have made it up, and it is about to be signed
 * with the current one.
 *
 * @internal
 */
export function limitEarlierCookieCache(
	ctx: GenericEndpointContext,
	cache: DecodedCookieCache,
): DecodedCookieCache {
	const { session } = cache.session;
	const sessionExpiresAt = Math.min(
		new Date(session.expiresAt).getTime(),
		capSessionExpiresAt(
			ctx.context.options,
			session.createdAt,
			getDate(ctx.context.sessionConfig.expiresIn, "sec"),
		).getTime(),
	);
	const maxAge =
		ctx.context.authCookies.sessionData.attributes.maxAge || 60 * 5;
	return {
		...cache,
		session: {
			...cache.session,
			session: { ...session, expiresAt: new Date(sessionExpiresAt) },
		},
		expiresAt: Math.min(
			cache.expiresAt,
			getDate(maxAge, "sec").getTime(),
			sessionExpiresAt,
		),
	};
}

/**
 * Signs the session's cookies again with the current secret where an earlier
 * one signed them, so that the earlier secret can be removed later without
 * signing the person out. Nothing lives longer than it would have, and a cookie
 * this response sets is left alone.
 *
 * An earlier secret may be known to somebody, so what it signed is no proof.
 * Call this only for a session that the session store confirmed, and pass a
 * `cookieCache` only where there is no store.
 *
 * @internal
 */
export async function renewSignedSessionCookies(
	ctx: GenericEndpointContext,
	cookies: {
		sessionToken: Verified<{ value: string }>;
		dontRememberMe: Verified<{ value: string }> | false | null;
		cookieCache: DecodedCookieCache | null;
		sessionId: string;
		userId: string;
		/** When the session ends. */
		expiresAt: Date | string | number;
	},
) {
	const { sessionToken, dontRememberMe, cookieCache } = cookies;
	const { authCookies } = ctx.context;
	const record = ctx.context.sessionCookieRecord;
	if (isBearerSession(ctx, { id: cookies.sessionId })) {
		if (!sessionToken.current) {
			const session = { id: cookies.sessionId, token: sessionToken.value };
			await handSessionToBearer(ctx, session);
			if (record) record.reissued = sessionToken.value;
		}
		return;
	}
	const secondsUntil = (time: Date | string | number) =>
		Math.floor((new Date(time).getTime() - Date.now()) / 1000);

	const sessionMaxAge = Math.min(
		ctx.context.sessionConfig.expiresIn,
		secondsUntil(cookies.expiresAt),
	);
	if (
		!sessionToken.current &&
		sessionMaxAge > 0 &&
		!hasPendingSetCookie(ctx, authCookies.sessionToken.name)
	) {
		await ctx.setSignedCookie(
			authCookies.sessionToken.name,
			sessionToken.value,
			ctx.context.secret,
			{
				...authCookies.sessionToken.attributes,
				maxAge: dontRememberMe ? undefined : sessionMaxAge,
			},
		);
		if (record) record.reissued = sessionToken.value;
	}
	if (
		dontRememberMe &&
		!dontRememberMe.current &&
		!hasPendingSetCookie(ctx, authCookies.dontRememberToken.name)
	) {
		await ctx.setSignedCookie(
			authCookies.dontRememberToken.name,
			dontRememberMe.value,
			ctx.context.secret,
			authCookies.dontRememberToken.attributes,
		);
	}
	if (
		cookieCache &&
		!cookieCache.current &&
		!hasPendingSetCookie(ctx, authCookies.sessionData.name)
	) {
		const cacheMaxAge = secondsUntil(cookieCache.expiresAt);
		if (cacheMaxAge > 0) {
			await writeCookieCache(
				ctx,
				cookieCache.session,
				cacheMaxAge,
				!!dontRememberMe,
			);
		}
	}
	if (
		ctx.context.options.account?.storeAccountCookie &&
		!hasPendingSetCookie(ctx, authCookies.accountData.name)
	) {
		const cookie = await readAccountCookieOf(ctx, cookies.userId);
		if (cookie && !cookie.current && cookie.account.exp) {
			await setAccountCookie(
				ctx,
				cookie.account,
				Math.min(
					cookie.account.exp * 1000,
					new Date(cookies.expiresAt).getTime(),
				),
			);
		}
	}
}

async function verifyCompactCookieCache(
	value: string,
	secret: string | SecretConfig,
) {
	// A value that does not decode is no cache at all, like one that is absent.
	let text: string;
	try {
		text = binary.decode(base64Url.decode(value));
	} catch {
		return null;
	}
	const parsed = parseCompactCookieCache(safeJSONParse(text));
	if (!parsed) {
		return null;
	}
	// The signature covers the payload as serialized after parsing, so only
	// text that serializes back unchanged carries the values that were signed.
	const serialized = JSON.stringify({
		session: parsed.session,
		expiresAt: parsed.expiresAt,
		signature: parsed.signature,
	});
	if (serialized !== text) {
		return null;
	}

	const signed = JSON.stringify({
		...parsed.session,
		expiresAt: parsed.expiresAt,
	});
	const verified = await verifyWithSecrets(secret, (candidate) =>
		createHMAC("SHA-256", "base64urlnopad").verify(
			candidate,
			signed,
			parsed.signature,
		),
	);
	return verified && { ...parsed, current: verified.current };
}

async function verifyJwtCookieCache(
	value: string,
	secret: string | SecretConfig,
) {
	return verifyWithSecrets(
		secret,
		async (candidate) =>
			(await verifySecretJWT<JWTPayload>(value, candidate)) ?? false,
	);
}

/** The current secret on its own first, which tells whether it was the one. */
async function decryptCookieCache(
	value: string,
	secret: string | SecretConfig,
) {
	const decrypt = (key: string | SecretConfig) =>
		symmetricDecodeJWT<JWTPayload>(value, key, "entro-auth-session");
	const [current, ...earlier] = getVerificationSecrets(secret);
	const payload = await decrypt(current);
	if (payload) return { value: payload, current: true };
	const rotated = earlier.length ? await decrypt(secret) : null;
	return rotated && { value: rotated, current: false };
}

/**
 * Verifies and decodes the cookie cache. `current` is `false` when it was made
 * with a configured secret other than the current one.
 */
export async function decodeCookieCache(
	ctx: GenericEndpointContext,
	value: string,
): Promise<DecodedCookieCache | null> {
	const strategy =
		ctx.context.options.session?.cookieCache?.strategy || "compact";

	if (strategy === "jwe") {
		return parseJwtCookieCache(
			await decryptCookieCache(value, ctx.context.secretConfig),
		);
	}

	if (strategy === "jwt") {
		const cookieCacheSigner = ctx.context.sessionConfig.cookieCacheSigner;
		if (cookieCacheSigner) {
			const verified = await cookieCacheSigner.verify(ctx, value);
			if (!verified) {
				return null;
			}
			return {
				session: verified.payload,
				expiresAt: verified.expiresAt,
				// The signer has keys of its own.
				current: true,
			};
		}

		return parseJwtCookieCache(
			await verifyJwtCookieCache(value, ctx.context.secretConfig),
		);
	}

	const parsed = await verifyCompactCookieCache(
		value,
		ctx.context.secretConfig,
	);
	if (!parsed) {
		return null;
	}

	const payload = parseCookieCachePayload(parsed.session);
	return payload
		? {
				session: payload,
				expiresAt: parsed.expiresAt,
				current: parsed.current,
			}
		: null;
}

function parseJwtCookieCache(
	verified: { value: JWTPayload; current: boolean } | null,
) {
	const payload = parseCookieCachePayload(verified?.value);
	if (!verified || !payload) {
		return null;
	}
	const { exp } = verified.value;
	return {
		session: payload,
		expiresAt: exp ? exp * 1000 : Date.now(),
		current: verified.current,
	};
}

/**
 * The `Max-Age` of a remembered session cookie: the session's idle lifetime,
 * or what is left of `session.absoluteExpiresIn` when that is less, so the
 * cookie never outlives the session.
 */
export function getSessionCookieMaxAge(
	ctx: GenericEndpointContext,
	createdAt: Date | string,
) {
	const limit = getSessionExpiryLimit(ctx.context.options, createdAt);
	const secondsLeft = Math.floor((limit - Date.now()) / 1000);
	return Math.max(
		0,
		Math.min(ctx.context.sessionConfig.expiresIn, secondsLeft),
	);
}

export async function setSessionCookie(
	ctx: GenericEndpointContext,
	session: {
		session: Session & Record<string, unknown>;
		user: User;
	},
	dontRememberMe?: boolean | undefined,
	overrides?: Partial<CookieOptions> | undefined,
) {
	// The session of a call made through `auth.api.$asUser` lives for that
	// call only, and no person signed in to it: it never goes into a cookie.
	if (isActorSession(session.session)) {
		return;
	}
	// Neither does a session a plugin made without a row in the session store:
	// an API key's session has the key itself as its token.
	if (await isSessionOutsideStore(session.session.token)) {
		return;
	}
	const record = ctx.context.sessionCookieRecord;
	if (record) {
		record.reissued = undefined;
		record.replacing = undefined;
	}
	if (await handSessionToBearer(ctx, session.session)) {
		await setCookieCache(ctx, session, false);
		ctx.context.setNewSession(session);
		return;
	}
	const dontRememberMeCookie = await getSignedCookie(
		ctx,
		ctx.context.authCookies.dontRememberToken.name,
	);
	// if dontRememberMe is not set, use the cookie value
	dontRememberMe =
		dontRememberMe !== undefined ? dontRememberMe : !!dontRememberMeCookie;

	const options = ctx.context.authCookies.sessionToken.attributes;
	const maxAge = dontRememberMe
		? undefined
		: getSessionCookieMaxAge(ctx, session.session.createdAt);
	await ctx.setSignedCookie(
		ctx.context.authCookies.sessionToken.name,
		session.session.token,
		ctx.context.secret,
		{
			...options,
			maxAge,
			...overrides,
		},
	);

	if (dontRememberMe) {
		await ctx.setSignedCookie(
			ctx.context.authCookies.dontRememberToken.name,
			"true",
			ctx.context.secret,
			ctx.context.authCookies.dontRememberToken.attributes,
		);
	} else if (dontRememberMeCookie) {
		// A marker left by an earlier non-remembered session would otherwise
		// keep this persistent session from being refreshed.
		expireCookie(ctx, ctx.context.authCookies.dontRememberToken);
	}
	await setCookieCache(ctx, session, dontRememberMe);
	ctx.context.setNewSession(session);
}

/**
 * {@link setSessionCookie} for a session that takes the place of the request's
 * own one, which was ended for it. For a bearer token's session that is no
 * switch to another: the new token goes where the old one came from.
 *
 * @internal
 */
export async function setReplacingSessionCookie(
	ctx: GenericEndpointContext,
	replaced: { id: string },
	session: Parameters<typeof setSessionCookie>[1],
	dontRememberMe?: boolean | undefined,
) {
	const record = ctx.context.sessionCookieRecord;
	if (record?.bearer && isBearerSession(ctx, replaced)) {
		record.bearer.sessionId = session.session.id;
	}
	await setSessionCookie(ctx, session, dontRememberMe);
	if (record) record.replacing = true;
}

type CookieScrubView = GenericEndpointContext & {
	responseHeaders?: Headers;
	context: GenericEndpointContext["context"] & { responseHeaders?: Headers };
};

/**
 * Remove any prior `Set-Cookie` entries on the current response whose cookie
 * name matches `cookieName` or any chunked variant (`${cookieName}.0`, etc.).
 *
 * Prevents a valid cookie value from leaking on the wire when the same cookie
 * is set and then expired within a single request (e.g. `/sign-in/email`
 * writes credential session cookies and the 2FA after-hook expires them).
 * Browsers honor the expiring entry, but anything reading the raw response
 * headers — proxy/LB logs, server-side SDK consumers, observability tools —
 * sees the earlier valid value and could replay it (bypassing the 2FA gate
 * when the cookie cache is enabled).
 *
 * Scrubs both the local middleware scope's `responseHeaders` and the outer
 * endpoint scope's `ctx.context.responseHeaders`, because plugin after-hooks
 * run in a fresh local scope while accumulated response headers live on the
 * outer one. `scoped.context` is required by {@link GenericEndpointContext}
 * but unit-test mocks pass a minimal object via `as any`, so we use optional
 * chaining defensively. The `Set` collapses the case where both scopes
 * reference the same `Headers`.
 */
function removeSetCookieEntries(
	ctx: GenericEndpointContext,
	cookieName: string,
) {
	const scoped = ctx as CookieScrubView;
	const targets = new Set<Headers>();
	if (scoped.responseHeaders) targets.add(scoped.responseHeaders);
	if (scoped.context?.responseHeaders)
		targets.add(scoped.context.responseHeaders);

	const exact = `${cookieName}=`;
	const chunk = `${cookieName}.`;

	for (const headers of targets) {
		// `Headers.getSetCookie()` is standard on Node ≥18.14, Bun, Deno, and
		// Cloudflare Workers, but older Node and some polyfilled Headers shims
		// expose Set-Cookie as a collapsed string. Parse that fallback before
		// rewriting the header so stale session cookies don't survive there.
		const existing =
			typeof headers.getSetCookie === "function"
				? headers.getSetCookie()
				: splitSetCookieHeader(headers.get("set-cookie") || "");
		if (!existing.length) continue;
		const survivors = existing.filter(
			(entry) => !entry.startsWith(exact) && !entry.startsWith(chunk),
		);
		if (survivors.length === existing.length) continue;
		headers.delete("set-cookie");
		for (const entry of survivors) {
			headers.append("set-cookie", entry);
		}
	}
}

/**
 * Removes a cookie, and each part of one that was split, from a `Cookie`
 * header. Answers the names it removed.
 */
function removeRequestCookie(headers: Headers, name: string): string[] {
	const cookies = [...parseCookies(headers.get("cookie") || "")];
	const isOfIt = (key: string) =>
		key === name || parseCookieChunkIndex(name, key) !== null;
	headers.set(
		"cookie",
		cookies
			.filter(([key]) => !isOfIt(key))
			.map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
			.join("; "),
	);
	return cookies.map(([key]) => key).filter(isOfIt);
}

/**
 * Lets the session of a bearer token take the place of the one the request's
 * cookies name, for the hooks that are still to run and the endpoint. Takes
 * that session's cookies out of `headers`, and undoes what a hook that ran
 * earlier and read it left behind: the session on the context, and the cookies
 * of a refresh, whose token would be handed to the bearer client.
 *
 * @internal
 */
export function leaveCookieSession(
	ctx: GenericEndpointContext,
	headers: Headers,
	token: string,
) {
	const { context } = ctx;
	const { sessionToken, sessionData, dontRememberToken, accountData } =
		context.authCookies;
	// The "remember me" marker stays: a sign-in, or its second step, reads it.
	const hidden = [sessionToken, sessionData].flatMap(({ name }) =>
		removeRequestCookie(headers, name),
	);
	const bearer = context.sessionCookieRecord?.bearer;
	if (bearer) bearer.hiddenCookies = hidden;
	// Another session was put there on purpose, such as an API key's.
	if (context.session?.session.token === token) context.session = null;
	if (context.newSession && context.newSession.session.token !== token) return;
	context.setNewSession(null);
	if (context.sessionCookieRecord) {
		context.sessionCookieRecord.reissued = undefined;
		context.sessionCookieRecord.replacing = undefined;
	}
	for (const cookie of [
		sessionToken,
		sessionData,
		dontRememberToken,
		accountData,
	]) {
		removeSetCookieEntries(ctx, cookie.name);
	}
}

/**
 * Whether the response already has a pending `Set-Cookie` for `cookieName`
 * or a chunked variant.
 */
function hasPendingSetCookie(
	ctx: GenericEndpointContext,
	cookieName: string,
): boolean {
	const scoped = ctx as CookieScrubView;
	const targets = new Set<Headers>();
	if (scoped.responseHeaders) targets.add(scoped.responseHeaders);
	if (scoped.context?.responseHeaders)
		targets.add(scoped.context.responseHeaders);

	const exact = `${cookieName}=`;
	const chunk = `${cookieName}.`;

	for (const headers of targets) {
		const existing =
			typeof headers.getSetCookie === "function"
				? headers.getSetCookie()
				: splitSetCookieHeader(headers.get("set-cookie") || "");
		if (
			existing.some(
				(entry) => entry.startsWith(exact) || entry.startsWith(chunk),
			)
		) {
			return true;
		}
	}
	return false;
}

/**
 * Expires a cookie by setting `maxAge: 0` while preserving its attributes
 */
export function expireCookie(
	ctx: GenericEndpointContext,
	cookie: EntroAuthCookie,
) {
	removeSetCookieEntries(ctx, cookie.name);
	ctx.setCookie(cookie.name, "", {
		...cookie.attributes,
		maxAge: 0,
	});
}

/**
 * The account cookie of this user. One that names somebody else is refused and
 * cleared: it holds a provider's tokens, and came from another sign-in than
 * the session did. For a bearer token's session it is refused only: the cookie
 * may be right for the browser's own. That is the session of the request,
 * unless `ofBearer` tells of the one this response sets.
 *
 * With a database that is what switching accounts leaves behind. Without one
 * the tokens are kept nowhere else, so the refusal is logged.
 *
 * @internal
 */
export async function readAccountCookieOf(
	ctx: GenericEndpointContext,
	userId: string,
	ofBearer = !!ctx.context.sessionCookieRecord?.bearer?.sessionId,
) {
	const cookie = await readAccountCookie(ctx);
	// Some databases number their rows, and the cookie carries what they gave.
	if (!cookie || String(cookie.account.userId) === String(userId)) {
		return cookie;
	}
	const record = ctx.context.sessionCookieRecord;
	if (
		!hasServerAccountStore(ctx.context.options) &&
		!record?.accountCookieRefused
	) {
		const { providerId } = cookie.account;
		ctx.context.logger.warn(
			ofBearer
				? `The account cookie of provider "${providerId}" was ignored: it names another user than the session of the request's bearer token.`
				: `The account cookie of provider "${providerId}" was refused and cleared: it names another user than the session. The person has to sign in with the provider again for its tokens.`,
		);
	}
	if (record) record.accountCookieRefused = true;
	if (
		!ofBearer &&
		!hasPendingSetCookie(ctx, ctx.context.authCookies.accountData.name)
	) {
		expireAccountCookie(ctx);
	}
	return null;
}

/** Expires the account cookie, and each part of one that was split. */
function expireAccountCookie(ctx: GenericEndpointContext) {
	const { accountData } = ctx.context.authCookies;
	expireCookie(ctx, accountData);
	const accountStore = createAccountStore(
		accountData.name,
		accountData.attributes,
		ctx,
	);
	accountStore.setCookies(accountStore.clean());
}

export function deleteSessionCookie(
	ctx: GenericEndpointContext,
	skipDontRememberMe?: boolean | undefined,
) {
	const { sessionToken, sessionData, dontRememberToken, accountData } =
		ctx.context.authCookies;
	const { newSession, sessionCookieRecord } = ctx.context;
	const bearer = sessionCookieRecord?.bearer;
	// A sign-in in this response that is taken back (its second step is still to
	// come) was about to replace the browser's session, bearer token or not.
	const endsSignIn = !!newSession && !isBearerSession(ctx, newSession.session);
	if (bearer?.sessionId && !endsSignIn) {
		// The bearer token's session ends. The session cookies the request may
		// have are another one's: only what this response was about to set is
		// taken back.
		bearer.handedOn = undefined;
		for (const cookie of [sessionToken, sessionData, accountData]) {
			removeSetCookieEntries(ctx, cookie.name);
		}
		if (!skipDontRememberMe) {
			removeSetCookieEntries(ctx, dontRememberToken.name);
		}
		return;
	}
	expireCookie(ctx, sessionToken);
	expireCookie(ctx, sessionData);

	if (ctx.context.options.account?.storeAccountCookie) {
		expireAccountCookie(ctx);
	}

	if (ctx.context.oauthConfig.storeStateStrategy === "cookie") {
		expireCookie(ctx, ctx.context.createAuthCookie("oauth_state"));
	}

	// Use createSessionStore to clean up all session data chunks
	const sessionStore = createSessionStore(
		sessionData.name,
		sessionData.attributes,
		ctx,
	);
	const cleanCookies = sessionStore.clean();
	sessionStore.setCookies(cleanCookies);

	if (!skipDontRememberMe) {
		expireCookie(ctx, dontRememberToken);
	}
}

function isEmbeddedSessionExpired(
	session: { expiresAt?: unknown } | undefined,
) {
	if (!session?.expiresAt) {
		return false;
	}

	const expiresAt = new Date(
		session.expiresAt as string | number | Date,
	).getTime();
	return Number.isFinite(expiresAt) && expiresAt < Date.now();
}

export type EligibleCookies = (string & {}) | (keyof EntroAuthCookies & {});

export const getSessionCookie = (
	request: Request | Headers,
	config?:
		| {
				cookiePrefix?: string;
				cookieName?: string;
				path?: string;
		  }
		| undefined,
) => {
	const headers =
		request instanceof Headers || !("headers" in request)
			? request
			: request.headers;
	const cookies = headers.get("cookie");
	if (!cookies) {
		return null;
	}
	const { cookieName = "session_token", cookiePrefix = "entro-auth" } =
		config || {};
	const parsedCookie = parseCookies(cookies);
	// Prefer __Secure- (HTTPS-only) over a non-secure leftover.
	const getCookie = (name: string) =>
		parsedCookie.get(`${SECURE_COOKIE_PREFIX}${name}`) ??
		parsedCookie.get(name);

	const sessionToken =
		getCookie(`${cookiePrefix}.${cookieName}`) ||
		getCookie(`${cookiePrefix}-${cookieName}`);
	if (sessionToken) {
		return sessionToken;
	}

	return null;
};

type CookieCacheVersion =
	| string
	| ((
			session: CookieCachePayload["session"],
			user: CookieCachePayload["user"],
	  ) => Awaitable<string>);

async function matchesVersion(
	payload: CookieCachePayload,
	version: CookieCacheVersion,
) {
	const expectedVersion =
		typeof version === "string"
			? version
			: await version(payload.session, payload.user);
	return (payload.version || "1") === expectedVersion;
}

/**
 * The secrets `getCookieCache` checks with, found as `entroAuth()` finds them:
 * the options first, then the environment. A `secret` passed on its own is the
 * only one that counts.
 */
function resolveCookieCacheSecret(
	config:
		| {
				secret?: string;
				secrets?: Array<{ version: number; value: string }>;
		  }
		| undefined,
): string | SecretConfig {
	const secret =
		config?.secret || env.ENTRO_AUTH_SECRET || env.AUTH_SECRET || "";
	const secrets =
		config?.secrets ??
		(config?.secret ? null : parseSecretsEnv(env.ENTRO_AUTH_SECRETS));
	if (secrets?.length) {
		return buildSecretConfig(secrets, secret);
	}
	if (!secret) {
		throw new EntroAuthError(
			"getCookieCache requires a secret to be provided. Either pass `secret` or `secrets` as an option or set the ENTRO_AUTH_SECRET or ENTRO_AUTH_SECRETS environment variable",
		);
	}
	return secret;
}

/**
 * Reads the session from the cookie cache, without a request or a query, for
 * code that decides where to send a visitor, such as a middleware.
 *
 * It is an optimistic read and not an authorization check. It does not ask
 * whether the session still exists or belongs to the session cookie, and does
 * not know the `cookieCache.maxAge` of the instance. A cache made with any
 * secret it is given is taken at its word, so a secret that has leaked has to be
 * removed from the list. Use `auth.api.getSession` for whatever needs a person
 * to be signed in.
 */
export const getCookieCache = async <
	S extends CookieCachePayload = CookieCachePayload,
>(
	request: Request | Headers,
	config?:
		| {
				cookiePrefix?: string;
				cookieName?: string;
				isSecure?: boolean;
				secret?: string;
				/**
				 * Versioned secrets, as given to `entroAuth({ secrets })`. A cache
				 * made with any of them is accepted.
				 *
				 * @default the `ENTRO_AUTH_SECRETS` environment variable
				 */
				secrets?: Array<{ version: number; value: string }>;
				strategy?: "compact" | "jwt" | "jwe"; // base64-hmac for backward compatibility
				jwt?:
					| {
							jwks?: JSONWebKeySet;
							issuer?: string;
							audience?: string;
					  }
					| undefined;
				version?: CookieCacheVersion;
		  }
		| undefined,
) => {
	const headers =
		request instanceof Headers || !("headers" in request)
			? request
			: request.headers;
	const cookies = headers.get("cookie");
	if (!cookies) {
		return null;
	}
	const { cookieName = "session_data", cookiePrefix = "entro-auth" } =
		config || {};
	const name =
		config?.isSecure !== undefined
			? config.isSecure
				? `${SECURE_COOKIE_PREFIX}${cookiePrefix}.${cookieName}`
				: `${cookiePrefix}.${cookieName}`
			: isProduction
				? `${SECURE_COOKIE_PREFIX}${cookiePrefix}.${cookieName}`
				: `${cookiePrefix}.${cookieName}`;
	const parsedCookie = parseCookies(cookies);

	// Check for chunked cookies
	let sessionData = parsedCookie.get(name);
	if (!sessionData) {
		// Try to reconstruct from chunks
		const chunks: Array<{ index: number; value: string }> = [];
		for (const [cookieName, value] of parsedCookie.entries()) {
			if (cookieName.startsWith(name + ".")) {
				const parts = cookieName.split(".");
				const indexStr = parts.at(-1);
				const index = parseInt(indexStr || "0", 10);
				if (!isNaN(index)) {
					chunks.push({ index, value });
				}
			}
		}

		if (chunks.length > 0) {
			// Sort by index and join
			chunks.sort((a, b) => a.index - b.index);
			sessionData = chunks.map((c) => c.value).join("");
		}
	}

	if (sessionData) {
		const strategy = config?.strategy || "compact";

		if (strategy === "jwe") {
			const secret = resolveCookieCacheSecret(config);
			// Use JWE strategy (encrypted)
			const decoded = await symmetricDecodeJWT<unknown>(
				sessionData,
				secret,
				"entro-auth-session",
			);
			const payload = parseCookieCachePayload(decoded);
			if (!payload) return null;

			if (config?.version) {
				const versionMatches = await matchesVersion(payload, config.version);
				if (!versionMatches) return null;
			}
			if (isEmbeddedSessionExpired(payload.session)) return null;

			return payload as S;
		} else if (strategy === "jwt") {
			const jwks = config?.jwt?.jwks;
			let payload: CookieCachePayload | null;
			if (jwks) {
				payload = await verifySessionCookieJwtWithJwks(sessionData, jwks, {
					issuer: config?.jwt?.issuer,
					audience: config?.jwt?.audience,
				});
			} else {
				const secret = resolveCookieCacheSecret(config);
				const verified = await verifyJwtCookieCache(sessionData, secret);
				payload = parseCookieCachePayload(verified?.value);
			}
			if (!payload) return null;

			if (config?.version) {
				const versionMatches = await matchesVersion(payload, config.version);
				if (!versionMatches) return null;
			}
			if (isEmbeddedSessionExpired(payload.session)) return null;

			return payload as S;
		} else {
			const secret = resolveCookieCacheSecret(config);
			// Use compact strategy (or legacy base64-hmac)
			const sessionDataPayload = await verifyCompactCookieCache(
				sessionData,
				secret,
			);
			if (!sessionDataPayload) {
				return null;
			}
			const payload = parseCookieCachePayload(sessionDataPayload.session);
			if (!payload) {
				return null;
			}
			if (config?.version) {
				const versionMatches = await matchesVersion(payload, config.version);
				if (!versionMatches) return null;
			}

			// The compact strategy carries no `exp` claim, so the outer cache window
			// and the embedded session lifetime must be checked explicitly (the
			// jwt/jwe strategies get the outer window from their `exp` claim).
			if (
				typeof sessionDataPayload.expiresAt === "number" &&
				sessionDataPayload.expiresAt < Date.now()
			) {
				return null;
			}
			if (isEmbeddedSessionExpired(payload.session)) {
				return null;
			}

			return payload as S;
		}
	}
	return null;
};

export * from "./cookie-utils";
export {
	createSessionStore,
	getAccountCookie,
	getChunkedCookie,
	setAccountCookie,
} from "./session-store";
