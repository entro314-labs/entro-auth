import type { EntroAuthPlugin } from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { defineRequestState } from "@entro-auth/core/context";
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
 * The endpoints checked where they start: the address is in the request. A
 * two-step sign-in (an e-mail code, a magic link) is checked where the
 * address is given, before anything is sent to it.
 */
const ENTRY_PATHS = new Set([
	"/sign-up/email",
	"/sign-in/email",
	"/email-otp/send-verification-otp",
	"/sign-in/magic-link",
]);

/**
 * Provider sign-ins, whose address is known only once the provider has
 * answered. They are checked from the database hooks: before the user row is
 * made (a sign-up) or before the session is made (a sign-in).
 *
 * The value says where the address comes from. `account`: the account's own
 * address, which the provider named. `request`: only an address the request
 * itself gave, because the account's is made up (a wallet has none).
 */
const PROVIDER_PATHS = new Map<string, "account" | "request">([
	["/callback/:id", "account"],
	["/sign-in/social", "account"],
	["/one-tap/callback", "account"],
	["/sso/callback/:providerId", "account"],
	["/sso/callback", "account"],
	["/sso/saml2/sp/acs/:providerId", "account"],
	["/siwe/verify", "request"],
]);

/** The address a request itself gave, when it gave one. */
function requestEmail(context: { body?: unknown }): string | undefined {
	return stringField(context.body, "email")?.trim().toLowerCase() || undefined;
}

/**
 * Asks Entro Auth Infrastructure's Sentinel whether a sign-up or sign-in
 * should go on, and refuses it with `FORBIDDEN` (`SENTINEL_BLOCKED`) when the
 * answer is "block". Which checks block is set per connected app in the
 * dashboard.
 *
 * Checked:
 * - `/sign-up/email` (sign-up) and `/sign-in/email` (sign-in), before the
 *   endpoint runs;
 * - `/email-otp/send-verification-otp` with `type: "sign-in"` and
 *   `/sign-in/magic-link`, before the code or link is sent: a sign-up when no
 *   user has the address, else a sign-in;
 * - provider sign-ins once the provider has named the address, before the
 *   user is created (a sign-up) or before the session is created (a
 *   sign-in): `/callback/:id` for social and generic OAuth providers,
 *   `/sign-in/social` with an ID token, Google One Tap
 *   (`/one-tap/callback`), and single sign-on from `@entro-auth/sso`, both
 *   OpenID Connect (`/sso/callback`) and SAML (`/sso/saml2/sp/acs`). A
 *   refused callback redirects with `error=SENTINEL_BLOCKED`, to the app's
 *   error page or, for single sign-on, to the sign-in's `errorCallbackURL`
 *   or `callbackURL`; a refused ID-token or One Tap sign-in answers 403 with
 *   that code;
 * - a wallet sign-in (`/siwe/verify`), at the same two moments. A wallet has
 *   no address, so the check is made with the one the request gave, or with
 *   none: then only the checks that need no address apply.
 *
 * Not checked: sign-ins by username, phone number, passkey or anonymous
 * session, the OAuth proxy's callbacks, and whatever a plugin of your own
 * adds.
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
	/** A provider sign-up was checked in this request: its session is not. */
	const checkedSignUp = defineRequestState<boolean>(() => false);

	/**
	 * Asks the service and throws the refusal: `FORBIDDEN` on a block, and
	 * `SERVICE_UNAVAILABLE` when the check cannot be made and `failOpen` is
	 * false. A provider's callback turns either into a redirect to the app's
	 * error page with the code.
	 */
	async function check(
		ctx: Parameters<typeof requestDetails>[0] & {
			context: {
				logger: { warn(message: string): void; error(message: string): void };
			};
		},
		path: string,
		action: SentinelAction,
		email: string | undefined,
	) {
		if (!actions.has(action)) return;
		const asked: SentinelCheck = {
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
					ip: asked.ip,
					userAgent: asked.userAgent,
					country: asked.country,
				},
				schema: decisionSchema,
			});
		} catch (error) {
			return unavailable(isInfraError(error) ? error.message : String(error));
		}
		await options?.onDecision?.(decision, asked);
		if (decision.decision === "block") {
			throw APIError.from("FORBIDDEN", SENTINEL_ERROR_CODES.SENTINEL_BLOCKED);
		}
	}

	return {
		id: "sentinel",
		version: PACKAGE_VERSION,
		$ERROR_CODES: SENTINEL_ERROR_CODES,
		init(ctx) {
			hasKey = Boolean(resolveApiKey(options));
			if (!hasKey && failOpen) {
				ctx.logger.warn(
					"sentinel: no API key for Entro Auth Infrastructure (pass `apiKey` or set ENTRO_AUTH_API_KEY), so sign-ups and sign-ins are not checked",
				);
			} else if (!hasKey) {
				ctx.logger.error(
					"sentinel: no API key for Entro Auth Infrastructure (pass `apiKey` or set ENTRO_AUTH_API_KEY), and `failOpen` is false, so every checked sign-up and sign-in is refused",
				);
			}
			return {
				options: {
					databaseHooks: {
						user: {
							create: {
								before: async (user, context) => {
									const path = context?.path ?? "";
									const source = PROVIDER_PATHS.get(path);
									if (!context || !source) return;
									await checkedSignUp.set(true);
									await check(
										context,
										path,
										"sign-up",
										source === "account"
											? user.email.toLowerCase()
											: requestEmail(context),
									);
								},
							},
						},
						session: {
							create: {
								before: async (session, context) => {
									const path = context?.path ?? "";
									const source = PROVIDER_PATHS.get(path);
									if (!context || !source) return;
									if (await checkedSignUp.get()) return;
									let email = requestEmail(context);
									if (source === "account") {
										const user = await ctx.internalAdapter.findUserById(
											session.userId,
										);
										email = user?.email.toLowerCase();
									}
									await check(context, path, "sign-in", email);
								},
							},
						},
					},
				},
			};
		},
		hooks: {
			before: [
				{
					matcher: (context) => ENTRY_PATHS.has(context.path ?? ""),
					handler: createAuthMiddleware(async (ctx) => {
						const path = ctx.path ?? "";
						let action: SentinelAction =
							path === "/sign-up/email" ? "sign-up" : "sign-in";
						const email = stringField(ctx.body, "email")?.trim().toLowerCase();
						if (
							path === "/email-otp/send-verification-otp" ||
							path === "/sign-in/magic-link"
						) {
							if (
								path === "/email-otp/send-verification-otp" &&
								stringField(ctx.body, "type") !== "sign-in"
							) {
								return;
							}
							const existing = email
								? await ctx.context.internalAdapter.findUserByEmail(email)
								: null;
							action = existing ? "sign-in" : "sign-up";
						}
						await check(ctx, path, action, email);
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
};
