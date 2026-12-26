import type { GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { safeJSONParse } from "@entro-auth/core/utils/json";
import * as z from "zod";
import {
	assertFreshSession,
	getAuthoritativeSessionFromCtx,
	sessionMiddleware,
} from "../../../api";
import type { SecretConfig } from "../../../crypto";
import { symmetricDecrypt, symmetricEncrypt } from "../../../crypto";
import { generateRandomString } from "../../../crypto/random";
import { parseUserOutput } from "../../../db/schema";
import { shouldRequirePassword } from "../../../utils/password";
import { PACKAGE_VERSION } from "../../../version";
import { withTwoFactorClaim } from "../claim";
import { DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS } from "../constant";
import { TWO_FACTOR_ERROR_CODES } from "../error-code";
import type {
	TwoFactorProvider,
	TwoFactorTable,
	UserWithTwoFactor,
} from "../types";
import {
	assertTwoFactorNotLocked,
	recordTwoFactorFailure,
	requireSessionField,
	resetTwoFactorFailures,
	twoFactorIsOn,
	verifyTwoFactor,
} from "../verify-two-factor";

export interface BackupCodeOptions {
	/**
	 * The amount of backup codes to generate
	 *
	 * @default 10
	 */
	amount?: number | undefined;
	/**
	 * The length of the backup codes
	 *
	 * @default 10
	 */
	length?: number | undefined;
	/**
	 * An optional custom function to generate backup codes
	 */
	customBackupCodesGenerate?: (() => string[]) | undefined;
	/**
	 * How to store the backup codes in the database, whether encrypted or plain.
	 */
	storeBackupCodes?:
		| (
				| "plain"
				| "encrypted"
				| {
						encrypt: (token: string) => Promise<string>;
						decrypt: (token: string) => Promise<string>;
				  }
		  )
		| undefined;
	/**
	 * Allow generating backup codes without a password when the user does not
	 * have a credential account.
	 * When enabled, password is still required if a credential account exists.
	 * @default false
	 */
	allowPasswordless?: boolean | undefined;
}

function generateBackupCodesFn(options?: BackupCodeOptions | undefined) {
	return Array.from({ length: options?.amount ?? 10 })
		.fill(null)
		.map(() => generateRandomString(options?.length ?? 10, "a-z", "0-9", "A-Z"))
		.map((code) => `${code.slice(0, 5)}-${code.slice(5)}`);
}

export async function encodeBackupCodes(
	codes: string[],
	secret: string | SecretConfig,
	options?: BackupCodeOptions | undefined,
): Promise<string> {
	const json = JSON.stringify(codes);
	if (options?.storeBackupCodes === "encrypted") {
		return symmetricEncrypt({ data: json, key: secret });
	}
	if (
		typeof options?.storeBackupCodes === "object" &&
		"encrypt" in options?.storeBackupCodes
	) {
		return options.storeBackupCodes.encrypt(json);
	}
	return json;
}

export async function generateBackupCodes(
	secret: string | SecretConfig,
	options?: BackupCodeOptions | undefined,
) {
	const backupCodes = options?.customBackupCodesGenerate
		? options.customBackupCodesGenerate()
		: generateBackupCodesFn(options);
	return {
		backupCodes,
		encryptedBackupCodes: await encodeBackupCodes(backupCodes, secret, options),
	};
}

export async function verifyBackupCode(
	data: {
		backupCodes: string;
		code: string;
	},
	key: string | SecretConfig,
	options?: BackupCodeOptions | undefined,
) {
	const codes = await getBackupCodes(data.backupCodes, key, options);
	if (!codes) {
		return {
			status: false,
			updated: null,
		};
	}
	return {
		status: codes.includes(data.code),
		updated: codes.filter((code) => code !== data.code),
	};
}

export async function getBackupCodes(
	backupCodes: string,
	key: string | SecretConfig,
	options?: BackupCodeOptions | undefined,
) {
	if (options?.storeBackupCodes === "encrypted") {
		const decrypted = await symmetricDecrypt({ key, data: backupCodes });
		return safeJSONParse<string[]>(decrypted);
	}
	if (
		typeof options?.storeBackupCodes === "object" &&
		"decrypt" in options?.storeBackupCodes
	) {
		const decrypted = await options?.storeBackupCodes.decrypt(backupCodes);
		return safeJSONParse<string[]>(decrypted);
	}

	return safeJSONParse<string[]>(backupCodes);
}

/**
 * Stores the backup codes left after one was used. The write is guarded on the
 * codes that were read before the check, so of two uses of the same code at
 * the same moment only one succeeds: the other is refused with `CONFLICT`.
 */
export async function storeRemainingBackupCodes(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	twoFactor: TwoFactorTable,
	remainingCodes: string[],
	options?: BackupCodeOptions | undefined,
): Promise<void> {
	const updated = await ctx.context.adapter.incrementOne({
		model: twoFactorTable,
		where: [
			{ field: "id", value: twoFactor.id },
			{ field: "backupCodes", value: twoFactor.backupCodes },
		],
		increment: {},
		set: {
			backupCodes: await encodeBackupCodes(
				remainingCodes,
				ctx.context.secretConfig,
				options,
			),
		},
	});
	if (!updated) {
		throw APIError.fromStatus("CONFLICT", {
			message: "Failed to verify backup code. Please try again.",
		});
	}
}

const verifyBackupCodeBodySchema = z.object({
	code: z.string().meta({
		description: `A backup code to verify. Eg: "123456"`,
	}),
	/**
	 * Disable setting the session cookie
	 */
	disableSession: z
		.boolean()
		.meta({
			description: "If true, the session cookie will not be set.",
		})
		.optional(),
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

const viewBackupCodesBodySchema = z.object({
	userId: z.coerce.string().meta({
		description: `The user ID to view all backup codes. Eg: "user-id"`,
	}),
});

export const backupCode2fa = (opts: BackupCodeOptions) => {
	const twoFactorTable = "twoFactor";
	const passwordSchema = z.string().meta({
		description: "The users password.",
	});
	const generateBackupCodesBodySchema = opts.allowPasswordless
		? z.object({
				password: passwordSchema.optional(),
			})
		: z.object({
				password: passwordSchema,
			});

	return {
		id: "backup_code",
		version: PACKAGE_VERSION,
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/verify-backup-code`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.verifyBackupCode`
			 *
			 * **client:**
			 * `authClient.twoFactor.verifyBackupCode`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#api-method-two-factor-verify-backup-code)
			 */
			verifyBackupCode: createAuthEndpoint(
				"/two-factor/verify-backup-code",

				{
					method: "POST",
					body: verifyBackupCodeBodySchema,
					metadata: {
						openapi: {
							description: "Verify a backup code for two-factor authentication",
							responses: {
								"200": {
									description: "Backup code verified successfully",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: {
													user: {
														type: "object",
														properties: {
															id: {
																type: "string",
																description: "Unique identifier of the user",
															},
															email: {
																type: "string",
																format: "email",
																nullable: true,
																description: "User's email address",
															},
															emailVerified: {
																type: "boolean",
																nullable: true,
																description: "Whether the email is verified",
															},
															name: {
																type: "string",
																nullable: true,
																description: "User's name",
															},
															image: {
																type: "string",
																format: "uri",
																nullable: true,
																description: "User's profile image URL",
															},
															twoFactorEnabled: {
																type: "boolean",
																description:
																	"Whether two-factor authentication is enabled for the user",
															},
															createdAt: {
																type: "string",
																format: "date-time",
																description:
																	"Timestamp when the user was created",
															},
															updatedAt: {
																type: "string",
																format: "date-time",
																description:
																	"Timestamp when the user was last updated",
															},
														},
														required: [
															"id",
															"twoFactorEnabled",
															"createdAt",
															"updatedAt",
														],
														description:
															"The authenticated user object with two-factor details",
													},
													session: {
														type: "object",
														properties: {
															token: {
																type: "string",
																description: "Session token",
															},
															userId: {
																type: "string",
																description:
																	"ID of the user associated with the session",
															},
															createdAt: {
																type: "string",
																format: "date-time",
																description:
																	"Timestamp when the session was created",
															},
															expiresAt: {
																type: "string",
																format: "date-time",
																description:
																	"Timestamp when the session expires",
															},
														},
														required: [
															"token",
															"userId",
															"createdAt",
															"expiresAt",
														],
														description:
															"The current session object, included unless disableSession is true",
													},
												},
												required: ["user", "session"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					const {
						session,
						proven,
						beginAttempt,
						completeChallenge,
						consumeChallenge,
						restoreChallenge,
						finishing,
					} = await verifyTwoFactor(ctx, ctx.body);
					const user = session.user as UserWithTwoFactor;
					const isSignIn = !session.session;
					const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
						model: twoFactorTable,
						where: [
							{
								field: "userId",
								value: user.id,
							},
						],
					});
					if (!twoFactor) {
						throw APIError.from(
							"BAD_REQUEST",
							TWO_FACTOR_ERROR_CODES.BACKUP_CODES_NOT_ENABLED,
						);
					}
					// The account's lockout holds for a signed-in session too, whose
					// wrong codes are counted below.
					await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
					// Enforce the per-challenge attempt budget on the sign-in path. A
					// signed-in session has no challenge; the lockout is its cap.
					const attempt = isSignIn
						? await beginAttempt(DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS)
						: null;
					let validate: Awaited<ReturnType<typeof verifyBackupCode>>;
					try {
						validate = await verifyBackupCode(
							{
								backupCodes: twoFactor.backupCodes,
								code: ctx.body.code,
							},
							ctx.context.secretConfig,
							opts,
						);
					} catch (error) {
						// A server error before the code is checked must not spend the slot.
						await attempt?.restore();
						throw error;
					}
					if (!validate.status || !validate.updated) {
						await attempt?.recordFailure();
						await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
						throw APIError.from(
							"UNAUTHORIZED",
							TWO_FACTOR_ERROR_CODES.INVALID_BACKUP_CODE,
						);
					}
					// The challenge goes first: one that ran out or was revoked while
					// the code was being checked (a new password ends it) is refused
					// here, before a code is spent or the failure count is cleared.
					await finishing(attempt, () => consumeChallenge(ctx));

					// The write is guarded on the codes as they were read. When another
					// code of the same account was used in the meantime, the codes are
					// read again and the write repeated, as long as this code is still
					// among them: two different codes used at once both succeed.
					let stored = twoFactor;
					let remaining = validate.updated;
					for (let tries = 1; ; tries++) {
						try {
							await storeRemainingBackupCodes(
								ctx,
								twoFactorTable,
								stored,
								remaining,
								opts,
							);
							break;
						} catch (error) {
							if (
								!isAPIError(error) ||
								error.status !== "CONFLICT" ||
								tries === 3
							) {
								// No wrong code, and nothing was spent: the attempt and the
								// challenge go back, so the same sign-in can be tried again.
								await attempt?.restore();
								await restoreChallenge();
								throw error;
							}
							const fresh = await ctx.context.adapter.findOne<TwoFactorTable>({
								model: twoFactorTable,
								where: [{ field: "id", value: twoFactor.id }],
							});
							const again = fresh
								? await verifyBackupCode(
										{ backupCodes: fresh.backupCodes, code: ctx.body.code },
										ctx.context.secretConfig,
										opts,
									)
								: null;
							if (!fresh || !again?.status || !again.updated) {
								await attempt?.restore();
								await restoreChallenge();
								throw error;
							}
							stored = fresh;
							remaining = again.updated;
						}
					}

					return finishing(attempt, async () => {
						await resetTwoFactorFailures(ctx, twoFactorTable, stored);
						if (!ctx.body.disableSession) {
							return proven(ctx);
						}
						await completeChallenge(ctx);
						return ctx.json({
							token: session.session?.token,
							user: parseUserOutput(ctx.context.options, session.user),
						});
					});
				},
			),
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/generate-backup-codes`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.generateBackupCodes`
			 *
			 * **client:**
			 * `authClient.twoFactor.generateBackupCodes`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#api-method-two-factor-generate-backup-codes)
			 */
			generateBackupCodes: createAuthEndpoint(
				"/two-factor/generate-backup-codes",
				{
					method: "POST",
					body: generateBackupCodesBodySchema,
					use: [sessionMiddleware],
					metadata: {
						openapi: {
							description:
								"Generate new backup codes for two-factor authentication",
							responses: {
								"200": {
									description: "Backup codes generated successfully",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: {
													status: {
														type: "boolean",
														description:
															"Indicates if the backup codes were generated successfully",
														enum: [true],
													},
													backupCodes: {
														type: "array",
														items: { type: "string" },
														description:
															"Array of generated backup codes in plain text",
													},
												},
												required: ["status", "backupCodes"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					// From the store: a session kept in the cookie cache can have
					// been revoked since.
					const session = await getAuthoritativeSessionFromCtx(ctx);
					if (!session) {
						throw APIError.from("UNAUTHORIZED", {
							message: "Unauthorized",
							code: "UNAUTHORIZED",
						});
					}
					const user = session.user as UserWithTwoFactor;
					const requirePassword = await shouldRequirePassword(
						ctx,
						user.id,
						opts.allowPasswordless,
					);
					if (requirePassword) {
						if (!ctx.body.password) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.INVALID_PASSWORD,
							);
						}
						await ctx.context.password.checkPassword(user.id, ctx);
					} else {
						// No password stands for the person here, so the session has
						// to have signed in recently.
						assertFreshSession(ctx, session.session);
					}
					// Under the account's claim, so that a setup being written at
					// the same moment does not show codes these replace.
					return withTwoFactorClaim(ctx, user.id, async (held) => {
						// From the database: a session can lag behind it, and while
						// two-factor is off the row is a setup whose codes were
						// shown to whoever started it.
						const twoFactor = (await twoFactorIsOn(ctx, user.id))
							? await ctx.context.adapter.findOne<TwoFactorTable>({
									model: twoFactorTable,
									where: [{ field: "userId", value: user.id }],
								})
							: null;
						if (!twoFactor) {
							throw APIError.from(
								"BAD_REQUEST",
								TWO_FACTOR_ERROR_CODES.TWO_FACTOR_NOT_ENABLED,
							);
						}
						const backupCodes = await generateBackupCodes(
							ctx.context.secretConfig,
							opts,
						);
						held();
						// Guarded on the codes that were seen: a write that lands
						// late must not replace codes handed out since.
						const replaced = await ctx.context.adapter.incrementOne({
							model: twoFactorTable,
							where: [
								{ field: "id", value: twoFactor.id },
								{ field: "backupCodes", value: twoFactor.backupCodes },
							],
							increment: {},
							set: { backupCodes: backupCodes.encryptedBackupCodes },
						});
						if (!replaced) {
							throw APIError.from(
								"CONFLICT",
								TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_TIMED_OUT,
							);
						}
						return ctx.json({
							status: true,
							backupCodes: backupCodes.backupCodes,
						});
					});
				},
			),
			/**
			 * A server-only function that returns a user's decrypted two-factor
			 * backup codes. It is not exposed over HTTP and has no client method;
			 * call it from trusted server code with a `userId` taken from an
			 * authenticated session.
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.viewBackupCodes`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#api-method-two-factor-view-backup-codes)
			 */
			viewBackupCodes: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: viewBackupCodesBodySchema,
				},
				async (ctx) => {
					const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
						model: twoFactorTable,
						where: [
							{
								field: "userId",
								value: ctx.body.userId,
							},
						],
					});
					if (!twoFactor) {
						throw APIError.from(
							"BAD_REQUEST",
							TWO_FACTOR_ERROR_CODES.BACKUP_CODES_NOT_ENABLED,
						);
					}
					const decryptedBackupCodes = await getBackupCodes(
						twoFactor.backupCodes,
						ctx.context.secretConfig,
						opts,
					);

					if (!decryptedBackupCodes) {
						throw APIError.from(
							"BAD_REQUEST",
							TWO_FACTOR_ERROR_CODES.INVALID_BACKUP_CODE,
						);
					}
					return ctx.json({
						status: true,
						backupCodes: decryptedBackupCodes,
					});
				},
			),
		},
	} satisfies TwoFactorProvider;
};
