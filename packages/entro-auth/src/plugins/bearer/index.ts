import { serializeSignedCookie, verifySignedValue } from "@entro-auth/call";
import type { EntroAuthPlugin, GenericEndpointContext } from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { verifyWithSecrets } from "@entro-auth/core/utils/secrets";
import { isSessionAccepted } from "../../api";
import {
	leaveCookieSession,
	parseCookies,
	parseSetCookieHeader,
} from "../../cookies";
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

/** The session of a token, if there is one that has not ended and is accepted. */
async function findLiveSession(ctx: GenericEndpointContext, token: string) {
	const found = await ctx.context.internalAdapter.findSession(token);
	return found &&
		found.session.expiresAt > new Date() &&
		(await isSessionAccepted(ctx, found))
		? found
		: null;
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
						// As the session cookie is read, so that no token is accepted here
						// and refused there.
						const verified = await verifyWithSecrets(
							c.context.secretConfig,
							(secret) => verifySignedValue(decodedToken, secret),
						);
						if (!verified) {
							return;
						}
						const { value } = verified;
						const existingHeaders = (c.request?.headers ||
							c.headers) as Headers;
						const cookie = parseCookies(
							existingHeaders.get("cookie") ?? "",
						).get(c.context.authCookies.sessionToken.name);
						const headers = new Headers(
							Object.fromEntries(existingHeaders?.entries()),
						);
						const cookieToken = cookie?.split(".")[0];
						const record = c.context.sessionCookieRecord;
						if (record && cookieToken !== value) {
							record.bearer = { sessionToken: value };
							// Another session's cookie came along. It gives way to a token
							// that stands for a session, and to nothing less.
							if (cookieToken) {
								// Where that is not known, the request fails: answering it as
								// either session's could be wrong.
								const found = await findLiveSession(c, value).catch((e) => {
									c.context.logger.error(
										"Failed to look up the session of a bearer token",
										e,
									);
									throw APIError.from(
										"INTERNAL_SERVER_ERROR",
										BASE_ERROR_CODES.FAILED_TO_GET_SESSION,
										{ cause: e },
									);
								});
								if (found === null) {
									record.bearer = undefined;
									return;
								}
								record.bearer = {
									sessionToken: value,
									sessionId: found.session.id,
									userId: found.user.id,
									besideCookie: true,
								};
								leaveCookieSession(c, headers, cookieToken);
							}
						}
						setRequestCookie(
							headers,
							c.context.authCookies.sessionToken.name,
							decodedToken,
						);
						// What is returned reaches the endpoint only, once every before
						// hook has run. The hooks still to run read these headers, which
						// are this call's own copy.
						c.headers?.set("cookie", headers.get("cookie") ?? "");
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
							: ctx.context.sessionCookieRecord?.bearer?.handedOn;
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
