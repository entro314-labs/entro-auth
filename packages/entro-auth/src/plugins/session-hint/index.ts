import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { createAuthMiddleware } from "@entro314labs/entro-auth-core/api";
import { parseSetCookieHeader } from "../../cookies";
import { PACKAGE_VERSION } from "../../version";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"session-hint": {
			creator: typeof sessionHint;
		};
	}
}

/** The hint cookie's name when none is configured. */
export const SESSION_HINT_COOKIE_NAME = "entro-auth.session_hint";

export interface SessionHintOptions {
	/**
	 * Name of the hint cookie. Give the client plugin the same name.
	 * @default "entro-auth.session_hint"
	 */
	cookieName?: string | undefined;
}

/**
 * Keeps a cookie a page's own script can read beside the session cookie, which
 * it cannot. The hint says only that this browser was handed a session; it
 * carries nothing of it and proves nothing. A page that is the same for
 * everyone (prerendered, cached) reads it to decide whether asking for the
 * session is worth a request, so a visitor who never signed in costs the
 * server none.
 *
 * The hint is set whenever the session cookie is, with the same lifetime and
 * attributes except `HttpOnly`, and removed whenever the session cookie is.
 */
export const sessionHint = (options?: SessionHintOptions | undefined) => {
	const cookieName = options?.cookieName ?? SESSION_HINT_COOKIE_NAME;

	return {
		id: "session-hint",
		version: PACKAGE_VERSION,
		hooks: {
			after: [
				{
					matcher() {
						return true;
					},
					handler: createAuthMiddleware(async (ctx) => {
						const setCookie = ctx.context.responseHeaders?.get("set-cookie");
						if (!setCookie) {
							return;
						}
						const sessionCookie = parseSetCookieHeader(setCookie).get(
							ctx.context.authCookies.sessionToken.name,
						);
						if (!sessionCookie) {
							return;
						}
						const attributes = {
							...ctx.context.authCookies.sessionToken.attributes,
							// The point of the hint: a script may read it.
							httpOnly: false,
						};
						const ended =
							!sessionCookie.value || sessionCookie["max-age"] === 0;
						if (ended) {
							ctx.setCookie(cookieName, "", { ...attributes, maxAge: 0 });
							return;
						}
						// A session cookie without a lifetime ends with the browser
						// session, and so does its hint.
						ctx.setCookie(cookieName, "1", {
							...attributes,
							maxAge: sessionCookie["max-age"],
						});
					}),
				},
			],
		},
		options,
	} satisfies EntroAuthPlugin;
};
