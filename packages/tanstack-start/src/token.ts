/**
 * The session token (a JWT from the `jwt` plugin) as the browser keeps it.
 *
 * Besides holding it in memory, the browser writes it to a cookie, so that a
 * page rendered on the server can send it to another API without signing a
 * new one, which would take a database round trip. Whoever can read the
 * cookie could also ask `/token` for the same token, and the API that
 * receives it checks its signature either way. The functions here only read
 * the token's claims to know how long to keep it; they verify nothing.
 */
export const DEFAULT_TOKEN_COOKIE = "entro-auth.api_token";

/** A token this close to running out is not used. */
const MARGIN_MS = 30_000;

/** One claim of a token, unverified; undefined when the text is not a JWT or lacks the claim. */
function claim(token: string, name: string): unknown {
	const payload = token.split(".")[1];
	if (!payload) return undefined;
	let claims: unknown;
	try {
		claims = JSON.parse(
			atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
		);
	} catch {
		return undefined;
	}
	if (typeof claims !== "object" || claims === null) return undefined;
	return Object.entries(claims).find(([key]) => key === name)?.[1];
}

/** When a token runs out, in milliseconds; null when the text is not a JWT with an expiry. */
export function tokenExpiry(token: string): number | null {
	const exp = claim(token, "exp");
	return typeof exp === "number" ? exp * 1000 : null;
}

/** Whose token it is (the `sub` claim), or null when the text is not a JWT with a subject. */
export function tokenSubject(token: string): string | null {
	const sub = claim(token, "sub");
	return typeof sub === "string" ? sub : null;
}

/** Whether a token can still be sent: it has an expiry, and that is not about to pass. */
export function usableToken(token: string, now: number): boolean {
	const expires = tokenExpiry(token);
	return expires !== null && expires - MARGIN_MS > now;
}

/** The usable token in a `Cookie` header (or `document.cookie`), or null. */
export function tokenFromCookies(
	cookies: string | null,
	cookieName: string,
	now: number,
): string | null {
	for (const part of cookies?.split(";") ?? []) {
		const [name, value] = part.trim().split("=");
		if (name === cookieName && value && usableToken(value, now)) return value;
	}
	return null;
}

/** The `document.cookie` assignment that keeps a token until it runs out, or drops it (null). */
export function tokenCookie(
	token: string | null,
	cookieName: string,
	now: number,
	secure: boolean,
): string {
	const expires = token === null ? null : tokenExpiry(token);
	const seconds =
		expires === null ? 0 : Math.max(0, Math.floor((expires - now) / 1000));
	return `${cookieName}=${token ?? ""}; Path=/; Max-Age=${seconds}; SameSite=Lax${secure ? "; Secure" : ""}`;
}
