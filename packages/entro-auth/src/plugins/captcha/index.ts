import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import {
	createAuthEndpoint,
	HIDE_METADATA,
} from "@entro314labs/entro-auth-core/api";
import { APIError } from "@entro314labs/entro-auth-core/error";
import { getIP } from "@entro314labs/entro-auth-core/utils/ip";
import * as z from "zod";
import { middlewareResponse } from "../../utils/middleware-response";
import { wildcardMatch } from "../../utils/wildcard";
import { PACKAGE_VERSION } from "../../version";
import { challengePageHTML, challengePageScript } from "./challenge-page";
import {
	defaultEndpoints,
	olderEndpointNames,
	Providers,
	siteVerifyMap,
} from "./constants";
import { CAPTCHA_ERROR_CODES, INTERNAL_ERROR_CODES } from "./error-codes";
import type { CaptchaOptions } from "./types";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		captcha: {
			creator: typeof captcha;
		};
	}
}

import * as verifyHandlers from "./verify-handlers";

export { CAPTCHA_ERROR_CODES } from "./error-codes";
export type * from "./types";

const normalizeEndpointPath = (pathname: string, basePath: string) => {
	const pathWithoutBase = pathname.startsWith(basePath)
		? pathname.slice(basePath.length)
		: pathname;
	let normalizedPathname = pathWithoutBase.replace(/\/{2,}/g, "/");
	if (!normalizedPathname.startsWith("/")) {
		normalizedPathname = `/${normalizedPathname}`;
	}
	if (normalizedPathname.length > 1 && normalizedPathname.endsWith("/")) {
		normalizedPathname = normalizedPathname.slice(0, -1);
	}
	return normalizedPathname;
};

export const captcha = (options: CaptchaOptions) =>
	({
		id: "captcha",
		version: PACKAGE_VERSION,
		$ERROR_CODES: CAPTCHA_ERROR_CODES,
		onRequest: async (request, ctx) => {
			try {
				const endpoints = options.endpoints?.length
					? options.endpoints
					: defaultEndpoints;

				const url = new URL(request.url);
				const basePath = ctx.options.basePath ?? "/api/auth";
				const pathname = normalizeEndpointPath(url.pathname, basePath);

				const isProtected = (path: string) =>
					endpoints.some((endpoint) =>
						endpoint.includes("*")
							? wildcardMatch(endpoint)(path)
							: endpoint === path,
					);
				const currentName = olderEndpointNames[pathname];
				const match =
					isProtected(pathname) ||
					(currentName !== undefined && isProtected(currentName));

				if (!match) {
					return undefined;
				}

				if (options.provider === Providers.VERCEL_BOTID) {
					return await verifyHandlers.vercelBotId({
						request,
						checkBotId: options.checkBotId,
						validateRequest: options.validateRequest,
					});
				}

				if (!options.secretKey) {
					throw new Error(INTERNAL_ERROR_CODES.MISSING_SECRET_KEY.message);
				}

				const captchaResponse = request.headers.get("x-captcha-response");
				// The provider compares this with the address that solved the
				// challenge, so it has to be the visitor's own. The rate limit's
				// address is an IPv6 visitor's /64 network instead.
				const remoteUserIP =
					getIP(request, {
						...ctx.options,
						advanced: {
							...ctx.options.advanced,
							ipAddress: {
								...ctx.options.advanced?.ipAddress,
								ipv6Subnet: 128,
							},
						},
					}) ?? undefined;

				if (!captchaResponse) {
					return middlewareResponse({
						message: CAPTCHA_ERROR_CODES.MISSING_RESPONSE.message,
						code: CAPTCHA_ERROR_CODES.MISSING_RESPONSE.code,
						status: 400,
					});
				}

				const siteVerifyURL =
					options.siteVerifyURLOverride || siteVerifyMap[options.provider];

				const handlerParams = {
					siteVerifyURL,
					captchaResponse,
					secretKey: options.secretKey,
					remoteIP: remoteUserIP,
				};

				if (options.provider === Providers.CLOUDFLARE_TURNSTILE) {
					return await verifyHandlers.cloudflareTurnstile({
						...handlerParams,
						logger: ctx.logger,
						expectedAction: options.expectedAction,
						allowedHostnames: options.allowedHostnames,
					});
				}

				if (options.provider === Providers.GOOGLE_RECAPTCHA) {
					return await verifyHandlers.googleRecaptcha({
						...handlerParams,
						minScore: options.minScore,
						expectedAction: options.expectedAction,
						allowedHostnames: options.allowedHostnames,
					});
				}

				if (options.provider === Providers.HCAPTCHA) {
					return await verifyHandlers.hCaptcha({
						...handlerParams,
						siteKey: options.siteKey,
					});
				}

				if (options.provider === Providers.CAPTCHAFOX) {
					return await verifyHandlers.captchaFox({
						...handlerParams,
						siteKey: options.siteKey,
					});
				}
			} catch (_error) {
				const errorMessage =
					_error instanceof Error ? _error.message : undefined;

				ctx.logger.error(errorMessage ?? "Unknown error", {
					endpoint: request.url,
					message: _error,
				});

				return middlewareResponse({
					message: CAPTCHA_ERROR_CODES.UNKNOWN_ERROR.message,
					code: CAPTCHA_ERROR_CODES.UNKNOWN_ERROR.code,
					status: 500,
				});
			}
		},
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * GET `/captcha/challenge`
			 *
			 * The hosted challenge page, for a client that cannot run the widget
			 * itself (`challengePage`). With `?part=script` it answers the page's
			 * own script.
			 */
			captchaChallenge: createAuthEndpoint(
				"/captcha/challenge",
				{
					method: "GET",
					query: z.object({ part: z.literal("script").optional() }).optional(),
					metadata: HIDE_METADATA,
				},
				async (ctx) => {
					const page =
						options.provider === Providers.CLOUDFLARE_TURNSTILE
							? options.challengePage
							: undefined;
					if (!page) {
						throw new APIError("NOT_FOUND");
					}
					if (ctx.query?.part === "script") {
						return new Response(challengePageScript, {
							headers: {
								"Content-Type": "text/javascript; charset=utf-8",
								"X-Content-Type-Options": "nosniff",
							},
						});
					}
					return new Response(challengePageHTML(page.siteKey), {
						headers: {
							"Content-Type": "text/html; charset=utf-8",
							"X-Content-Type-Options": "nosniff",
							"Cache-Control": "no-store",
						},
					});
				},
			),
		},
		options,
	}) satisfies EntroAuthPlugin;
