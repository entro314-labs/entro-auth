import { describe, expect, it } from "vitest";
import {
	tokenCookie,
	tokenExpiry,
	tokenFromCookies,
	tokenSubject,
	usableToken,
} from "./token";

const NOW = 1_800_000_000_000;
const COOKIE = "app.token";

function jwt(claims: Record<string, unknown>): string {
	const part = (value: unknown) =>
		btoa(JSON.stringify(value))
			.replaceAll("+", "-")
			.replaceAll("/", "_")
			.replaceAll("=", "");
	return `${part({ alg: "EdDSA" })}.${part(claims)}.signature`;
}

describe("the session token the browser keeps", () => {
	it("reads the expiry of a token, in milliseconds", () => {
		expect(tokenExpiry(jwt({ sub: "u", exp: 1_800_000_900 }))).toBe(
			1_800_000_900_000,
		);
	});

	it("answers null for text that is not a token with an expiry", () => {
		expect(tokenExpiry("nope")).toBeNull();
		expect(tokenExpiry("a.%%%.c")).toBeNull();
		expect(tokenExpiry(jwt({ sub: "u" }))).toBeNull();
		expect(tokenExpiry(jwt({ exp: "soon" }))).toBeNull();
	});

	it("reads whose token it is", () => {
		expect(tokenSubject(jwt({ sub: "user_1", exp: 1 }))).toBe("user_1");
		expect(tokenSubject(jwt({ exp: 1 }))).toBeNull();
		expect(tokenSubject("nope")).toBeNull();
	});

	it("stops using a token half a minute before it runs out", () => {
		expect(usableToken(jwt({ exp: NOW / 1000 + 31 }), NOW)).toBe(true);
		expect(usableToken(jwt({ exp: NOW / 1000 + 30 }), NOW)).toBe(false);
		expect(usableToken(jwt({ exp: NOW / 1000 - 1 }), NOW)).toBe(false);
	});

	it("finds a usable token among the cookies and ignores a spent or broken one", () => {
		const fresh = jwt({ exp: NOW / 1000 + 600 });
		expect(
			tokenFromCookies(`theme=dark; ${COOKIE}=${fresh}; other=1`, COOKIE, NOW),
		).toBe(fresh);
		expect(
			tokenFromCookies(
				`${COOKIE}=${jwt({ exp: NOW / 1000 - 5 })}`,
				COOKIE,
				NOW,
			),
		).toBeNull();
		expect(tokenFromCookies(`${COOKIE}=garbage`, COOKIE, NOW)).toBeNull();
		expect(tokenFromCookies(`other.token=${fresh}`, COOKIE, NOW)).toBeNull();
		expect(tokenFromCookies(null, COOKIE, NOW)).toBeNull();
	});

	it("keeps the cookie exactly as long as the token lasts, and drops it for null", () => {
		const fresh = jwt({ exp: NOW / 1000 + 600 });
		expect(tokenCookie(fresh, COOKIE, NOW, true)).toBe(
			`${COOKIE}=${fresh}; Path=/; Max-Age=600; SameSite=Lax; Secure`,
		);
		expect(tokenCookie(null, COOKIE, NOW, false)).toBe(
			`${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`,
		);
	});
});
