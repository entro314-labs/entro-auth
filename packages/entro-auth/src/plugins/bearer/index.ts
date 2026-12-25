import { serializeSignedCookie } from "@entro-auth/call";
import type { EntroAuthPlugin } from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { verifyWithSecrets } from "@entro-auth/core/utils/secrets";
import { getSessionCookieState } from "../../api/state/session-cookie";
import { parseCookies, parseSetCookieHeader } from "../../cookies";
import { setRequestCookie } from "../../cookies/cookie-utils";
import { PACKAGE_VERSION } from "../../version";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		bearer: {
			creator: typeof bearer;
		};
	}
}

export interface BearerOptions {
	/**
	 * If true, only signed tokens
	 * will be converted to session
	 * cookies
	 *
	 * @default false
	 */
	requireSignature?: boolean | undefined;
}

// RFC 7235: auth-scheme is case-insensitive
const BEARER_SCHEME = "bearer ";

function tryDecode(str: string): string {
	try {
		return decodeURIComponent(str);
	} catch {
		return str;
	}
}

/**
 * Converts bearer token to session cookie
 */
export const bearer = (options?: BearerOptions | undefined) => {
	return {
		id: "bearer",
		version: PACKAGE_VERSION,
		hooks: {
			before: [
				{
					matcher(context) {
						return Boolean(
							context.request?.headers.get("authorization") ||
							context.headers?.get("authorization"),
						);
					},
					handler: createAuthMiddleware(async (c) => {
						const authHeader =
							c.request?.headers.get("authorization") ||
							c.headers?.get("Authorization");
						if (!authHeader) {
							return;
						}
						if (
							authHeader.slice(0, BEARER_SCHEME.length).toLowerCase() !==
							BEARER_SCHEME
						) {
							return;
						}
						const token = authHeader.slice(BEARER_SCHEME.length).trim();
						if (!token) {
							return;
						}

						let decodedToken: string;

						if (token.includes(".")) {
							decodedToken = token.includes("%") ? tryDecode(token) : token;
						} else {
							if (options?.requireSignature) {
								return;
							}
							const signed = (
								await serializeSignedCookie("", token, c.context.secret)
							).replace("=", "");
							decodedToken = tryDecode(signed);
						}
						const [value = "", signature = ""] = decodedToken.split(".");
						const verified = await verifyWithSecrets(
							c.context.secretConfig,
							(secret) =>
								createHMAC("SHA-256", "base64urlnopad")
									.verify(secret, value, signature)
									// Not base64: no secret made it.
									.catch(() => null),
						);
						if (!verified) {
							return;
						}
						const existingHeaders = (c.request?.headers ||
							c.headers) as Headers;
						const cookie = parseCookies(
							existingHeaders.get("cookie") ?? "",
						).get(c.context.authCookies.sessionToken.name);
						if (cookie?.split(".")[0] !== value) {
							(await getSessionCookieState()).bearer = {};
						}
						const headers = new Headers(
							Object.fromEntries(existingHeaders?.entries()),
						);
						setRequestCookie(
							headers,
							c.context.authCookies.sessionToken.name,
							decodedToken,
						);
						return {
							context: {
								headers,
							},
						};
					}),
				},
			],
			after: [
				{
					matcher(context) {
						return true;
					},
					handler: createAuthMiddleware(async (ctx) => {
						const sessionCookie = parseSetCookieHeader(
							ctx.context.responseHeaders?.get("set-cookie") ?? "",
						).get(ctx.context.authCookies.sessionToken.name);
						if (sessionCookie?.["max-age"] === 0) {
							return;
						}
						const token = sessionCookie
							? sessionCookie.value
							: (await getSessionCookieState()).bearer?.renewed;
						if (!token) {
							return;
						}
						const exposedHeaders =
							ctx.context.responseHeaders?.get(
								"access-control-expose-headers",
							) || "";
						const headersSet = new Set([
							...exposedHeaders
								.split(",")
								.map((header) => header.trim())
								.filter(Boolean),
							"set-auth-token",
						]);
						ctx.setHeader("set-auth-token", token);
						ctx.setHeader(
							"Access-Control-Expose-Headers",
							Array.from(headersSet).join(", "),
						);
					}),
				},
			],
		},
		options,
	} satisfies EntroAuthPlugin;
};
