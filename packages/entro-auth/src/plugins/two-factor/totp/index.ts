import type { GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { base32 } from "@entro-auth/core/utils/base32";
import { createOTP } from "@entro-auth/core/utils/otp";
import * as z from "zod";
import { assertFreshSession, sessionMiddleware } from "../../../api";
import type { SymmetricDecryptOptions } from "../../../crypto";
import { symmetricDecrypt } from "../../../crypto";
import { parseUserOutput } from "../../../db/schema";
import { shouldRequirePassword } from "../../../utils/password";
import { PACKAGE_VERSION } from "../../../version";
import type { BackupCodeOptions } from "../backup-codes";
import { withTwoFactorClaim } from "../claim";
import {
	BACKUP_CODES_ONLY,
	DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS,
} from "../constant";
import { TWO_FACTOR_ERROR_CODES } from "../error-code";
import type {
	TwoFactorProvider,
	TwoFactorTable,
	UserWithTwoFactor,
} from "../types";
import { renewSessionAfterChange } from "../utils";
import {
	assertTwoFactorNotLocked,
	recordTwoFactorFailure,
	requireSessionField,
	resetTwoFactorFailures,
	twoFactorIsOn,
	verifyTwoFactor,
} from "../verify-two-factor";
import { claimTOTPStep, findTOTPSteps } from "./single-use";

export type TOTPOptions = {
	/**
	 * Issuer
	 */
	issuer?: string | undefined;
	/**
	 * How many digits the otp to be
	 *
	 * @default 6
	 */
	digits?: (6 | 8) | undefined;
	/**
	 * Period for otp in seconds.
	 * @default 30
	 */
	period?: number | undefined;
	/**
	 * Backup codes configuration
	 */
	backupCodes?: BackupCodeOptions | undefined;
	/**
	 * Allow retrieving the TOTP URI without a password when the user does not
	 * have a credential account.
	 * When enabled, password is still required if a credential account exists.
	 * @default false
	 */
	allowPasswordless?: boolean | undefined;
	/**
	 * Disable totp
	 */
	disable?: boolean | undefined;
};

const BASE32_PREFIX = "base32:";

/**
 * Secrets imported from other providers are stored as `base32:<secret>`.
 * Generated secrets never contain `:`, so they are used as-is.
 */
async function decryptTOTPSecret(options: SymmetricDecryptOptions) {
	const secret = await symmetricDecrypt(options);
	if (!secret.startsWith(BASE32_PREFIX)) {
		return secret;
	}
	return base32.decode(secret.slice(BASE32_PREFIX.length).toUpperCase());
}

/**
 * Checks a code from an authenticator app against an account's two-factor
 * row and spends its time step, so the same code verifies only once
 * (RFC 6238, section 5.2): a reused code fails like a wrong one. It does not
 * count the attempt toward the account's lockout: callers do that.
 *
 * @param beforeSpending Runs once the code is known to be right, and before its
 * step is spent. When it throws, the code can still be used.
 */
export async function verifyTOTPCode(
	ctx: GenericEndpointContext,
	twoFactor: TwoFactorTable,
	code: string,
	options?: Pick<TOTPOptions, "digits" | "period"> | undefined,
	beforeSpending?: () => Promise<unknown>,
): Promise<boolean> {
	const secret = await decryptTOTPSecret({
		key: ctx.context.secretConfig,
		data: twoFactor.secret,
	});
	const period = options?.period || 30;
	const steps = await findTOTPSteps(
		createOTP(secret, { period, digits: options?.digits || 6 }),
		code,
		period,
	);
	let status = steps.length > 0;
	if (status) await beforeSpending?.();
	for (const step of steps) {
		status =
			status &&
			(await claimTOTPStep(ctx, {
				twoFactorId: twoFactor.id,
				userId: twoFactor.userId,
				step,
				period,
			}));
	}
	return status;
}

const generateTOTPBodySchema = z.object({
	secret: z.string().meta({
		description: "The secret to generate the TOTP code",
	}),
});

const verifyTOTPBodySchema = z.object({
	code: z.string().meta({
		description: 'The otp code to verify. Eg: "012345"',
	}),
	/**
	 * if true, the device will be trusted
	 * for 30 days. It'll be refreshed on
	 * every sign in request within this time.
	 */
	trustDevice: z
		.boolean()
		.meta({
			description:
				"If true, the device will be trusted for 30 days. It'll be refreshed on every sign in request within this time. Eg: true",
		})
		.optional(),
	requireSession: requireSessionField,
});

export const totp2fa = (options?: TOTPOptions | undefined) => {
	const opts = {
		...options,
		digits: options?.digits || 6,
		period: options?.period || 30,
	};
	const passwordSchema = z.string().meta({
		description: "User password",
	});
	const getTOTPURIBodySchema = options?.allowPasswordless
		? z.object({
				password: passwordSchema.optional(),
			})
		: z.object({
				password: passwordSchema,
			});

	const twoFactorTable = "twoFactor";

	const generateTOTP = createAuthEndpoint.serverOnly(
		{
			method: "POST",
			body: generateTOTPBodySchema,
			metadata: {
				openapi: {
					summary: "Generate TOTP code",
					description: "Use this endpoint to generate a TOTP code",
					responses: {
						200: {
							description: "Successful response",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											code: {
												type: "string",
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
		async (ctx) => {
			if (options?.disable) {
				ctx.context.logger.error(
					"totp isn't configured. please pass totp option on two factor plugin to enable totp",
				);
				throw APIError.from("BAD_REQUEST", {
					message: "totp isn't configured",
					code: "TOTP_NOT_CONFIGURED",
				});
			}
			const code = await createOTP(ctx.body.secret, {
				period: opts.period,
				digits: opts.digits,
			}).totp();
			return { code };
		},
	);

	const getTOTPURI = createAuthEndpoint(
		"/two-factor/get-totp-uri",
		{
			method: "POST",
			use: [sessionMiddleware],
			body: getTOTPURIBodySchema,
			metadata: {
				openapi: {
					summary: "Get TOTP URI",
					description: "Use this endpoint to get the TOTP URI",
					responses: {
						200: {
							description: "Successful response",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											totpURI: {
												type: "string",
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
		async (ctx) => {
			if (options?.disable) {
				ctx.context.logger.error(
					"totp isn't configured. please pass totp option on two factor plugin to enable totp",
				);
				throw APIError.from("BAD_REQUEST", {
					message: "totp isn't configured",
					code: "TOTP_NOT_CONFIGURED",
				});
			}
			const user = ctx.context.session.user as UserWithTwoFactor;
			const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
				model: twoFactorTable,
				where: [
					{
						field: "userId",
						value: user.id,
					},
				],
			});
			// A row without a secret holds backup codes only.
			if (!twoFactor || twoFactor.secret === BACKUP_CODES_ONLY) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED,
				);
			}
			const secret = await decryptTOTPSecret({
				key: ctx.context.secretConfig,
				data: twoFactor.secret,
			});
			const requirePassword = await shouldRequirePassword(
				ctx,
				user.id,
				options?.allowPasswordless,
			);
			if (requirePassword) {
				if (!ctx.body.password) {
					throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_PASSWORD);
				}
				await ctx.context.password.checkPassword(user.id, ctx);
			} else {
				// No password stands for the person here, so the session has
				// to have signed in recently.
				assertFreshSession(ctx, ctx.context.session.session);
			}
			const totpURI = createOTP(secret, {
				digits: opts.digits,
				period: opts.period,
			}).url(options?.issuer || ctx.context.appName, user.email);
			return {
				totpURI,
			};
		},
	);

	const verifyTOTP = createAuthEndpoint(
		"/two-factor/verify-totp",
		{
			method: "POST",
			body: verifyTOTPBodySchema,
			metadata: {
				openapi: {
					summary: "Verify two factor TOTP",
					description: "Verify two factor TOTP",
					responses: {
						200: {
							description: "Successful response",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											status: {
												type: "boolean",
											},
										},
									},
								},
							},
						},
					},
				},
			},
		},
		async (ctx) => {
			if (options?.disable) {
				ctx.context.logger.error(
					"totp isn't configured. please pass totp option on two factor plugin to enable totp",
				);
				throw APIError.from("BAD_REQUEST", {
					message: "totp isn't configured",
					code: "TOTP_NOT_CONFIGURED",
				});
			}
			const {
				session,
				valid,
				proven,
				invalid,
				beginAttempt,
				consumeChallenge,
				restoreChallenge,
				finishing,
			} = await verifyTwoFactor(ctx, ctx.body);
			const user = session.user as UserWithTwoFactor;
			const isSignIn = !session.session;
			const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
				model: twoFactorTable,
				where: [{ field: "userId", value: user.id }],
			});

			// A row without a secret holds backup codes only.
			if (!twoFactor || twoFactor.secret === BACKUP_CODES_ONLY) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED,
				);
			}
			// During sign-in, reject explicitly unverified rows (abandoned enrollments).
			// Using === false instead of !twoFactor.verified so that pre-migration rows
			// where the field is absent/null are treated as verified (legacy-safe).
			if (isSignIn && twoFactor.verified === false) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED,
				);
			}
			// The account's lockout holds for a signed-in session too: its wrong
			// codes are counted below, or a stolen session could guess without limit.
			await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
			// Enforce the per-challenge attempt budget on the sign-in path. A
			// signed-in session has no challenge; the lockout is its cap.
			const attempt = isSignIn
				? await beginAttempt(DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS)
				: null;
			let status: boolean;
			try {
				// The challenge goes first, so that nothing of the account is
				// written for a sign-in that is refused after all.
				status = await verifyTOTPCode(ctx, twoFactor, ctx.body.code, opts, () =>
					consumeChallenge(ctx),
				);
			} catch (error) {
				// A server error before the code is checked must not spend the slot.
				await attempt?.restore();
				await restoreChallenge();
				throw error;
			}
			if (!status) {
				// A right code that was used before fails like a wrong one.
				await restoreChallenge();
				await attempt?.recordFailure();
				await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
				return invalid("INVALID_CODE");
			}
			const activeSession = session.session;
			if (!activeSession) {
				return finishing(attempt, async () => {
					await resetTwoFactorFailures(ctx, twoFactorTable, twoFactor);
					// The second step of a sign in turns nothing on. All it writes
					// is the mark on a row from before rows recorded it, which is
					// one guarded write and needs no claim: a sign in must not be
					// told to try again because the account is being changed.
					if (twoFactor.verified !== true) {
						await ctx.context.adapter.incrementOne<TwoFactorTable>({
							model: twoFactorTable,
							where: [
								{ field: "id", value: twoFactor.id },
								{ field: "secret", value: twoFactor.secret },
							],
							increment: {},
							set: { verified: true },
						});
					}
					return valid(ctx);
				});
			}
			await resetTwoFactorFailures(ctx, twoFactorTable, twoFactor);
			// A check by someone signed in to an account that has two-factor
			// on: nothing about the account changes, and the session is renewed. Whether it is on is read from the database,
			// since a session can lag behind it.
			if (twoFactor.verified === true && (await twoFactorIsOn(ctx, user.id))) {
				return proven(ctx);
			}
			// Enrollment mode: the row has not been verified yet. This covers a
			// fresh setup, adding an app to an account that has two-factor on
			// another way, and pre-migration rows where verified is
			// null/undefined. A row that reads as proved with two-factor off
			// comes this way too, to be looked at again under the claim.
			//
			// It is a change to the account's two-factor, made under its claim:
			// the row and whether two-factor is on are two writes, and another
			// request must not start the setup over, turn two-factor off or
			// finish the setup a second time between them.
			const turnedOn = await withTwoFactorClaim(
				ctx,
				user.id,
				async (held, claim) => {
					// Read again, now that nothing else changes them.
					const current = await ctx.context.adapter.findOne<TwoFactorTable>({
						model: twoFactorTable,
						where: [{ field: "id", value: twoFactor.id }],
					});
					// A setup that another call replaced meanwhile is not the one
					// the code was checked against.
					if (!current || current.secret !== twoFactor.secret) {
						throw APIError.from(
							"CONFLICT",
							TWO_FACTOR_ERROR_CODES.SETUP_ALREADY_STARTED,
						);
					}
					const isOn = await twoFactorIsOn(ctx, user.id);
					if (current.verified === true) {
						// Finished by another call meanwhile: with two-factor on
						// there is nothing left to do, and the code was right.
						//
						// With two-factor off, a row that was proved once is not a
						// setup that is waiting. It was left behind, by turning
						// two-factor off or by a write that failed, and whoever
						// holds its app and a session must not turn two-factor on
						// without the password. `enable` asks for it, and starts
						// over.
						if (!isOn) {
							throw APIError.from(
								"BAD_REQUEST",
								TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED,
							);
						}
						return "unchanged";
					}
					held();
					// A step taken once, guarded on what was read all the same:
					// where the claim keeps nobody out, of two calls one marks it.
					const proved = await ctx.context.adapter.incrementOne<TwoFactorTable>(
						{
							model: twoFactorTable,
							where: [
								{ field: "id", value: current.id },
								{ field: "secret", value: current.secret },
								...(current.verified === false
									? [{ field: "verified", value: false }]
									: []),
							],
							increment: {},
							set: { verified: true },
						},
					);
					if (!proved) {
						throw APIError.from(
							"CONFLICT",
							TWO_FACTOR_ERROR_CODES.SETUP_ALREADY_STARTED,
						);
					}
					if (isOn) return "unchanged";
					// If this fails, the row is proved with two-factor off: not
					// turned back, since a write that reported a failure may have
					// landed, and sign in refuses an app that is not proved. The
					// setup is started over with `enable`.
					held();
					return claim.updateUser({ twoFactorEnabled: true });
				},
			);
			if (turnedOn !== "unchanged") {
				const renewed = await renewSessionAfterChange(
					ctx,
					activeSession,
					turnedOn,
				);
				// The token and the user changed. `valid` would answer with both
				// as they were when the call came in.
				return ctx.json({
					token: renewed.token,
					user: parseUserOutput(ctx.context.options, turnedOn),
				});
			}
			return valid(ctx);
		},
	);

	return {
		id: "totp",
		version: PACKAGE_VERSION,
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * POST `/totp/generate`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.generateTOTP`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#totp)
			 */
			generateTOTP: generateTOTP,
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/get-totp-uri`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.getTOTPURI`
			 *
			 * **client:**
			 * `authClient.twoFactor.getTotpUri`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#getting-totp-uri)
			 */
			getTOTPURI: getTOTPURI,
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/verify-totp`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.verifyTOTP`
			 *
			 * **client:**
			 * `authClient.twoFactor.verifyTotp`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#verifying-totp)
			 */
			verifyTOTP,
		},
	} satisfies TwoFactorProvider;
};
