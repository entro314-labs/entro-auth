import { base64Url } from "@entro-auth/core/utils/base64";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";
import { parseCookies } from ".";

/**
 * The cookie cache is a convenience. A value that does not decode is no cache
 * at all: the session is read from the database, as when the cookie is absent.
 */
describe("a cookie cache value that is not base64url", () => {
	it.for([
		["value", "not base64!"],
		[
			"signature",
			base64Url.encode(
				JSON.stringify({
					session: {},
					expiresAt: Date.now() + 60_000,
					signature: "not base64!",
				}),
				{ padding: false },
			),
		],
	])(
		"falls back to the database when the cached %s is mangled",
		async ([, sessionData]) => {
			const { client, signInWithTestUser } = await getTestInstance({
				session: { cookieCache: { enabled: true } },
			});
			const { headers } = await signInWithTestUser();
			const cached = await client.getSession({ fetchOptions: { headers } });
			expect(cached.data?.session.token).toBeTruthy();
			const signedSessionToken = parseCookies(headers.get("cookie") || "").get(
				"entro-auth.session_token",
			);
			headers.set(
				"cookie",
				`entro-auth.session_token=${signedSessionToken}; entro-auth.session_data=${sessionData}`,
			);

			const session = await client.getSession({ fetchOptions: { headers } });

			expect(session.error).toBeNull();
			expect(session.data?.session.token).toBe(cached.data?.session.token);
		},
	);
});
