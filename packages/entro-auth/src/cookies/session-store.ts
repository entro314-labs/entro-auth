import type { CookieOptions } from "@entro-auth/call";
import { serializeCookie } from "@entro-auth/call";
import type { GenericEndpointContext, SecretConfig } from "@entro-auth/core";
import type { Account } from "@entro-auth/core/db";
import type { InternalLogger } from "@entro-auth/core/env";
import { safeJSONParse } from "@entro-auth/core/utils/json";
import { getVerificationSecrets } from "@entro-auth/core/utils/secrets";
import * as z from "zod";
import { shouldBindAccountCookieToSessionUser } from "../context/store-capabilities";
import { symmetricDecodeJWT, symmetricEncodeJWT } from "../crypto";
import { capSessionExpiresAt, getDate } from "../utils/date";
import { parseCookies } from "./cookie-utils";

/**
 * Per-cookie byte ceiling.
 * Safari's ~4093 floor is the lowest among browsers.
 * Kept a little under it for attributes added after sizing.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc6265#section-6.1
 * @see https://github.com/dotnet/aspnetcore/blob/aa5493528640932601bb82ef3295e4d8ca7e11c5/src/Shared/ChunkingCookieManager/ChunkingCookieManager.cs#L40
 */
const MAX_COOKIE_SIZE = 4050;

/**
 * Max chunks per cookie.
 * A larger value does not belong in a cookie.
 */
const MAX_COOKIE_CHUNKS = 100;

/**
 * Largest value that keeps the serialized cookie within {@link MAX_COOKIE_SIZE},
 * measured with the real `serializeCookie` writer so it stays in sync with the
 * wire. Non-positive when the name and attributes alone overflow.
 */
function getMaxCookieValueSize(name: string, options: CookieOptions): number {
	// serializeCookie mutates options (e.g. forces `secure`), so copy them.
	const overhead = serializeCookie(name, "", { ...options }).length;
	return MAX_COOKIE_SIZE - overhead;
}

interface Cookie {
	name: string;
	value: string;
	attributes: CookieOptions;
}

type Chunks = Record<string, string>;

function parseCookieChunkIndex(
	cookieName: string,
	name: string,
): number | null {
	const prefix = `${cookieName}.`;
	if (!name.startsWith(prefix)) return null;

	const suffix = name.slice(prefix.length);
	const index = Number(suffix);
	if (!Number.isSafeInteger(index) || index < 0 || String(index) !== suffix) {
		return null;
	}

	return index;
}

/**
 * Read all existing chunks from cookies
 */
function readExistingChunks(
	cookieName: string,
	ctx: GenericEndpointContext,
): Chunks {
	const chunks: Chunks = {};
	const cookies = parseCookies(ctx.headers?.get("cookie") || "");

	for (const [name, value] of cookies) {
		if (name !== cookieName && parseCookieChunkIndex(cookieName, name) === null)
			continue;
		chunks[name] = value;
	}

	return chunks;
}

/**
 * Split a cookie value into chunks if needed
 */
function chunkCookie(
	storeName: string,
	cookie: Cookie,
	chunks: Chunks,
	logger: InternalLogger,
): Cookie[] {
	// Size against the worst-case chunk name (highest index). A bare single
	// cookie only has more room.
	const chunkSize = getMaxCookieValueSize(
		`${cookie.name}.${MAX_COOKIE_CHUNKS - 1}`,
		cookie.attributes,
	);

	// No room for a value at all: fall into the skip branch below.
	const chunkCount =
		chunkSize > 0 ? Math.ceil(cookie.value.length / chunkSize) : Infinity;

	if (chunkCount <= 1) {
		chunks[cookie.name] = cookie.value;
		return [cookie];
	}

	if (chunkCount > MAX_COOKIE_CHUNKS) {
		// Skip the cache and fall back to the DB. The caller still expires stale chunks.
		logger.warn(
			`${storeName} cookie is too large to store even after chunking, so the cookie cache was skipped. Reduce the cached data size or avoid storing this data in cookies.`,
		);
		return [];
	}

	const cookies: Cookie[] = [];
	for (let i = 0; i < chunkCount; i++) {
		const name = `${cookie.name}.${i}`;
		const start = i * chunkSize;
		const value = cookie.value.substring(start, start + chunkSize);
		cookies.push({ ...cookie, name, value });
		chunks[name] = value;
	}

	logger.debug(`CHUNKING_${storeName.toUpperCase()}_COOKIE`, {
		message: `${storeName} cookie exceeds the ${MAX_COOKIE_SIZE} byte limit and was split into ${chunkCount} chunks.`,
		valueSize: cookie.value.length,
		chunkCount,
		chunkSizes: cookies.map((c) => c.value.length),
	});

	return cookies;
}

/**
 * Get all cookies that should be cleaned (removed)
 */
function getCleanCookies(
	chunks: Chunks,
	cookieOptions: CookieOptions,
): Record<string, Cookie> {
	const cleanedChunks: Record<string, Cookie> = {};
	for (const name in chunks) {
		cleanedChunks[name] = {
			name,
			value: "",
			attributes: { ...cookieOptions, maxAge: 0 },
		};
	}
	return cleanedChunks;
}

/**
 * Store that splits a cookie into numbered chunks when its serialized form
 * would exceed the per-cookie byte limit, expiring stale chunks as needed.
 *
 * @see https://github.com/nextauthjs/next-auth/blob/27b2519b84b8eb9cf053775dea29d577d2aa0098/packages/next-auth/src/core/lib/cookie.ts
 */
const storeFactory =
	(storeName: string) =>
	(
		cookieName: string,
		cookieOptions: CookieOptions,
		ctx: GenericEndpointContext,
	) => {
		const chunks = readExistingChunks(cookieName, ctx);
		const logger = ctx.context.logger;

		// Expiry cookies for all current chunks. chunk() and clean() both start here.
		const expireExistingChunks = (): Record<string, Cookie> => {
			const expired = getCleanCookies(chunks, cookieOptions);
			for (const name in chunks) {
				delete chunks[name];
			}
			return expired;
		};

		return {
			chunk(value: string, options?: Partial<CookieOptions>): Cookie[] {
				const cookies = expireExistingChunks();
				const chunked = chunkCookie(
					storeName,
					{
						name: cookieName,
						value,
						attributes: { ...cookieOptions, ...options },
					},
					chunks,
					logger,
				);
				for (const chunk of chunked) {
					cookies[chunk.name] = chunk;
				}
				return Object.values(cookies);
			},

			clean(): Cookie[] {
				return Object.values(expireExistingChunks());
			},

			setCookies(cookies: Cookie[]): void {
				for (const cookie of cookies) {
					ctx.setCookie(cookie.name, cookie.value, cookie.attributes);
				}
			},
		};
	};

export const createSessionStore = storeFactory("Session");
export const createAccountStore = storeFactory("Account");

export function getChunkedCookie(
	ctx: GenericEndpointContext,
	cookieName: string,
): string | null {
	const value = ctx.getCookie(cookieName);
	if (value) {
		return value;
	}

	const chunks: Array<{ index: number; value: string }> = [];

	const cookieHeader = ctx.headers?.get("cookie");
	if (!cookieHeader) {
		return null;
	}

	for (const [name, val] of parseCookies(cookieHeader)) {
		const index = parseCookieChunkIndex(cookieName, name);
		if (index === null) continue;
		chunks.push({ index, value: val });
	}

	if (chunks.length > 0) {
		chunks.sort((a, b) => a.index - b.index);
		return chunks.map((c) => c.value).join("");
	}

	return null;
}

/**
 * Sets the account cookie. It holds the provider's tokens for a session, so it
 * lasts no longer than one: `endsBy` is when that session ends, and without it
 * the lifetime of a new session counts.
 */
export async function setAccountCookie(
	c: GenericEndpointContext,
	accountData: Record<string, any>,
	endsBy?: Date | string | number | undefined,
) {
	const accountDataCookie = c.context.authCookies.accountData;
	const now = Date.now();
	const sessionEnds = endsBy
		? new Date(endsBy).getTime()
		: capSessionExpiresAt(
				c.context.options,
				new Date(now),
				getDate(c.context.sessionConfig.expiresIn, "sec"),
			).getTime();
	const maxAge = Math.min(
		accountDataCookie.attributes.maxAge ?? 60 * 5,
		Math.floor((sessionEnds - now) / 1000),
	);
	if (maxAge <= 0) return;
	const options = { ...accountDataCookie.attributes, maxAge };
	const data = await symmetricEncodeJWT(
		accountData,
		c.context.secretConfig,
		"entro-auth-account",
		maxAge,
	);

	const accountStore = createAccountStore(accountDataCookie.name, options, c);
	accountStore.setCookies(accountStore.chunk(data, options));
}

interface AccountCookie {
	account: Account & { exp?: number };
	/** Whether the current secret encrypted it. */
	current: boolean;
}

/** {@link getAccountCookie}, with whether the current secret made the cookie. */
export async function readAccountCookie(
	c: GenericEndpointContext,
): Promise<AccountCookie | null> {
	const value = getChunkedCookie(c, c.context.authCookies.accountData.name);
	if (!value) return null;
	const decode = async (secret: string | SecretConfig) =>
		safeJSONParse<AccountCookie["account"]>(
			await symmetricDecodeJWT(value, secret, "entro-auth-account"),
		);
	const [current, ...earlier] = getVerificationSecrets(c.context.secretConfig);
	const account = await decode(current);
	if (account) return { account, current: true };
	const rotated = earlier.length ? await decode(c.context.secretConfig) : null;
	return rotated && { account: rotated, current: false };
}

export async function getAccountCookie(
	c: GenericEndpointContext,
): Promise<Account | null> {
	return (await readAccountCookie(c))?.account ?? null;
}

/**
 * Whether the account cookie may be used in a session of this user. Without a
 * database each instance gives a person who signs in an id of its own, so a
 * cookie the current secret made is taken whatever user it names. An earlier
 * secret may be known to somebody, so its word for that is not enough.
 */
export function isAccountCookieOfUser(
	c: GenericEndpointContext,
	{ account, current }: AccountCookie,
	userId: string,
): boolean {
	return (
		account.userId === userId ||
		(current && !shouldBindAccountCookieToSessionUser(c.context.options))
	);
}

export const getSessionQuerySchema = z.optional(
	z.object({
		/**
		 * If cookie cache is enabled, it will disable the cache
		 * and fetch the session from the database
		 */
		disableCookieCache: z.coerce
			.boolean()
			.meta({
				description: "Disable cookie cache and fetch session from database",
			})
			.optional(),
		disableRefresh: z.coerce
			.boolean()
			.meta({
				description:
					"Disable session refresh. Useful for checking session status, without updating the session",
			})
			.optional(),
	}),
);
