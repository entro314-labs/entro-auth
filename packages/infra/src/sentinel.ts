import type { EntroAuthPlugin } from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { APIError } from "@entro-auth/core/error";
import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";
import * as z from "zod";
import type { InfraOptions } from "./client";
import { infraRequest, isInfraError, resolveApiKey } from "./client";
import { requestDetails, stringField } from "./request";
import { PACKAGE_VERSION } from "./version";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		sentinel: {
			creator: typeof sentinel;
		};
	}
}

/** The codes of the errors `sentinel()` refuses a request with. */
export const SENTINEL_ERROR_CODES = defineErrorCodes({
	SENTINEL_BLOCKED: "This request cannot be completed.",
	SENTINEL_UNAVAILABLE:
		"This request cannot be completed right now. Try again later.",
});

/** What Sentinel is asked about. */
export type SentinelAction = "sign-up" | "sign-in";

/** Sentinel's answer to one check. */
export interface SentinelDecision {
	decision: "allow" | "block";
	/**
	 * The checks that fired, whether or not they block: `disposable_email`,
	 * `credential_stuffing`, `impossible_travel`, `bot`.
	 */
	reasons: string[];
	requestId: string;
}

/** What was sent for a check, and from which endpoint. */
export interface SentinelCheck {
	action: SentinelAction;
	/** The endpoint path, as `/sign-in/email` or `/callback/:id`. */
	path: string;
	email?: string | undefined;
	ip?: string | undefined;
	userAgent?: string | undefined;
	country?: string | undefined;
}

/** Options of {@link sentinel}. */
export interface SentinelOptions extends InfraOptions {
	/**
	 * Let a request through when the check cannot be made (no key, a timeout,
	 * an error). With `false` such a request is refused with
	 * `SERVICE_UNAVAILABLE`.
	 * @default true
	 */
	failOpen?: boolean | undefined;
	/**
	 * What to check.
	 * @default ["sign-up", "sign-in"]
	 */
	actions?: SentinelAction[] | undefined;
	/**
	 * Called with every answer, before a block is applied. An error it throws
	 * fails the request.
	 */
	onDecision?:
		| ((
				decision: SentinelDecision,
				check: SentinelCheck,
		  ) => void | Promise<void>)
		| undefined;
}

const decisionSchema: z.ZodType<SentinelDecision> = z.object({
	decision: z.enum(["allow", "block"]),
	reasons: z.array(z.string()),
	requestId: z.string(),
});

/**
 * The endpoints checked. A two-step sign-in (an e-mail code, a magic link) is
 * checked where the address is given, before anything is sent to it.
 */
const COVERED_PATHS = new Set([
	"/sign-up/email",
	"/sign-in/email",
	"/email-otp/send-verification-otp",
	"/sign-in/magic-link",
	"/sign-in/social",
	"/callback/:id",
	"/oauth2/callback/:providerId",
]);

/**
 * Asks Entro Auth Infrastructure's Sentinel whether a sign-up or sign-in
 * should go on, before the endpoint runs, and refuses it with `FORBIDDEN`
 * (`SENTINEL_BLOCKED`) when the answer is "block". Which checks block is set
 * per connected app in the dashboard.
 *
 * Checked endpoints:
 * - `/sign-up/email` (sign-up) and `/sign-in/email` (sign-in), with the address;
 * - `/email-otp/send-verification-otp` with `type: "sign-in"` and
 *   `/sign-in/magic-link`, with the address: a sign-up when no user has it,
 *   else a sign-in;
 * - `/sign-in/social` with an `idToken`, `/callback/:id` and
 *   `/oauth2/callback/:providerId`: a sign-in, without an address, which the
 *   provider gives only later.
 *
 * Sentinel reads the events `dash()` sends (failed sign-ins for credential
 * stuffing, sign-ins with a country for impossible travel), so use both.
 *
 * @example
 * ```ts
 * import { entroAuth } from "entro-auth";
 * import { dash, sentinel } from "@entro-auth/infra";
 *
 * export const auth = entroAuth({
 *   plugins: [dash(), sentinel({ failOpen: true })],
 * });
 * ```
 */
export const sentinel = (options?: SentinelOptions | undefined) => {
	const failOpen = options?.failOpen ?? true;
	const actions = new Set<SentinelAction>(
		options?.actions ?? ["sign-up", "sign-in"],
	);
	let hasKey = false;

	return {
		id: "sentinel",
		version: PACKAGE_VERSION,
		$ERROR_CODES: SENTINEL_ERROR_CODES,
		init(ctx) {
			hasKey = Boolean(resolveApiKey(options));
			if (hasKey) return;
			if (failOpen) {
				ctx.logger.warn(
					"sentinel: no API key for Entro Auth Infrastructure (pass `apiKey` or set ENTRO_AUTH_API_KEY), so sign-ups and sign-ins are not checked",
				);
			} else {
				ctx.logger.error(
					"sentinel: no API key for Entro Auth Infrastructure (pass `apiKey` or set ENTRO_AUTH_API_KEY), and `failOpen` is false, so every checked sign-up and sign-in is refused",
				);
			}
		},
		hooks: {
			before: [
				{
					matcher: (context) => COVERED_PATHS.has(context.path ?? ""),
					handler: createAuthMiddleware(async (ctx) => {
						const path = ctx.path ?? "";
						let action: SentinelAction = "sign-in";
						let email: string | undefined;
						if (path === "/sign-in/social") {
							// Only a sign-in with the provider's ID token is completed
							// here; otherwise it goes on in the callback.
							const idToken: unknown =
								typeof ctx.body === "object" && ctx.body !== null
									? Reflect.get(ctx.body, "idToken")
									: undefined;
							if (!idToken) return;
						} else if (
							path === "/email-otp/send-verification-otp" ||
							path === "/sign-in/magic-link"
						) {
							if (
								path === "/email-otp/send-verification-otp" &&
								stringField(ctx.body, "type") !== "sign-in"
							) {
								return;
							}
							email = stringField(ctx.body, "email")?.trim().toLowerCase();
							const existing = email
								? await ctx.context.internalAdapter.findUserByEmail(email)
								: null;
							action = existing ? "sign-in" : "sign-up";
						} else if (
							path !== "/callback/:id" &&
							path !== "/oauth2/callback/:providerId"
						) {
							action = path === "/sign-up/email" ? "sign-up" : "sign-in";
							email = stringField(ctx.body, "email")?.trim().toLowerCase();
						}
						if (!actions.has(action)) return;

						const check: SentinelCheck = {
							action,
							path,
							email,
							...requestDetails(ctx),
						};
						const unavailable = (reason: string) => {
							if (failOpen) {
								ctx.context.logger.warn(
									`sentinel: ${path} was let through unchecked: ${reason}`,
								);
								return;
							}
							ctx.context.logger.error(
								`sentinel: ${path} was refused because it could not be checked: ${reason}`,
							);
							throw APIError.from(
								"SERVICE_UNAVAILABLE",
								SENTINEL_ERROR_CODES.SENTINEL_UNAVAILABLE,
							);
						};
						if (!hasKey) {
							return unavailable("no API key");
						}
						let decision: SentinelDecision;
						try {
							decision = await infraRequest(options, {
								method: "POST",
								path: "/infra/v1/sentinel/check",
								body: {
									action,
									email,
									ip: check.ip,
									userAgent: check.userAgent,
									country: check.country,
								},
								schema: decisionSchema,
							});
						} catch (error) {
							return unavailable(
								isInfraError(error) ? error.message : String(error),
							);
						}
						await options?.onDecision?.(decision, check);
						if (decision.decision === "block") {
							throw APIError.from(
								"FORBIDDEN",
								SENTINEL_ERROR_CODES.SENTINEL_BLOCKED,
							);
						}
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
};
