import type { CookieOptions } from "@entro314labs/entro-auth-call";
import type { Session, User } from "../db";

export type EntroAuthCookie = { name: string; attributes: CookieOptions };

export type EntroAuthCookies = {
	sessionToken: EntroAuthCookie;
	sessionData: EntroAuthCookie;
	accountData: EntroAuthCookie;
	dontRememberToken: EntroAuthCookie;
};

/**
 * A validated cookie-cache payload, including legacy payloads without a version.
 */
export type CookieCachePayload = {
	session: Session & Record<string, unknown>;
	user: User & Record<string, unknown>;
	updatedAt: number;
	version?: string | undefined;
	/** What `session.cookieCache.claims` answered when the cache was written. */
	claims?: Record<string, unknown> | undefined;
};
