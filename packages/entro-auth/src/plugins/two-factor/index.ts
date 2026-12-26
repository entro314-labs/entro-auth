import type { EntroAuthPlugin, GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint, createAuthMiddleware } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import {
	getImplicitAccountLink,
	setPendingSecondFactorUser,
} from "@entro-auth/core/utils/auth-completion";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { createOTP } from "@entro-auth/core/utils/otp";
import { verifyWithSecrets } from "@entro-auth/core/utils/secrets";
import { appendQueryParams } from "@entro-auth/core/utils/url";
import * as z from "zod";
import {
	assertFreshSession,
	sensitiveSessionMiddleware,
	sessionMiddleware,
} from "../../api";
import { asSignInGate } from "../../api/dispatch";
import {
	deleteSessionCookie,
	expireCookie,
	getSignedCookie,
	parseSetCookieHeader,
} from "../../cookies";
import { constantTimeEqual, symmetricEncrypt } from "../../crypto";
import { generateRandomString } from "../../crypto/random";
import { mergeSchema } from "../../db/schema";
import { isAPIError } from "../../utils/is-api-error";
import { shouldRequirePassword, validatePassword } from "../../utils/password";
import { bindToPassword } from "../../utils/password-bound";
import { PACKAGE_VERSION } from "../../version";
import type { BackupCodeOptions } from "./backup-codes";
import { backupCode2fa, generateBackupCodes } from "./backup-codes";
import { withTwoFactorClaim } from "./claim";
import {
	ALL_SIGN_IN_PATHS,
	BACKUP_CODES_ONLY,
	CREDENTIAL_SIGN_IN_PATHS,
	TRUST_DEVICE_COOKIE_MAX_AGE,
	TRUST_DEVICE_COOKIE_NAME,
	TWO_FACTOR_COOKIE_NAME,
	TWO_FACTOR_METHODS_PARAM,
	TWO_FACTOR_REDIRECT_PARAM,
} from "./constant";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";
import { warnWhenLinkingIsClosed } from "./linking-warning";
import { otp2fa } from "./otp";
import { hasPasskey, passkeySecondFactorEnabled } from "./passkey";
import { schema } from "./schema";
import { totp2fa } from "./totp";
import type {
	TwoFactorOptions,
	TwoFactorTable,
	UserWithTwoFactor,
} from "./types";
import { renewSessionAfterChange } from "./utils";
import { verifyTwoFactorCodeEndpoint } from "./verify-code";
import {
	discardUnfinishedEnrollment,
	secondSteps,
	turnTwoFactorOff,
	twoFactorIsOn,
} from "./verify-two-factor";

export type { TwoFactorClaim } from "./claim";
export { passkeyBeingRemoved, withTwoFactorClaim } from "./claim";
export { renewSessionAfterChange } from "./utils";
export {
	BACKUP_CODES_ONLY,
	DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS,
} from "./constant";
export * from "./error-code";
export {
	assertTwoFactorNotLocked,
	discardUnfinishedEnrollment,
	recordTwoFactorFailure,
	requireSessionField,
	resetTwoFactorFailures,
	twoFactorIsOn,
	verifyTwoFactor,
} from "./verify-two-factor";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"two-factor": {
			creator: typeof twoFactor;
		};
	}
}
const conflict = () =>
	APIError.from("CONFLICT", TWO_FACTOR_ERROR_CODES.SETUP_ALREADY_STARTED);

/**
 * Replaces members of the row that was read, if the row is still what was
 * read. The backup codes are part of that only when they are being replaced:
 * codes that stay may be used, or asked for anew, at any moment.
 *
 * @throws `SETUP_ALREADY_STARTED` (409) when another call changed the row.
 */
async function replaceRow(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	existing: TwoFactorTable,
	set: Pick<TwoFactorTable, "secret" | "verified"> & { backupCodes?: string },
) {
	const replaced = await ctx.context.adapter.incrementOne<TwoFactorTable>({
		model: twoFactorTable,
		where: [
			{ field: "id", value: existing.id },
			{ field: "secret", value: existing.secret },
			...(set.backupCodes === undefined
				? []
				: [{ field: "backupCodes", value: existing.backupCodes }]),
			// As it was read, finished or not: a setup must not have been
			// finished since.
			{ field: "verified", value: existing.verified ?? null },
		],
		increment: {},
		set,
	});
	if (!replaced) throw conflict();
}

/**
 * Starts a setup in the row of an account that has two-factor on already,
 * leaving its backup codes alone. They are the codes the person saved: a
 * setup that is started and left must not take them away, and they are not
 * shown again.
 *
 * @throws `SETUP_ALREADY_STARTED` (409) for the call whose secret is not
 * the stored one.
 */
async function changeSecret(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	existing: TwoFactorTable,
	set: Pick<TwoFactorTable, "secret" | "verified">,
) {
	await replaceRow(ctx, twoFactorTable, existing, set);
	const stored = await ctx.context.adapter.findOne<TwoFactorTable>({
		model: twoFactorTable,
		where: [{ field: "id", value: existing.id }],
	});
	if (stored?.secret !== set.secret) throw conflict();
}

/**
 * Writes the row of a setup that is being started, in place of the one that
 * was read, if there was one.
 *
 * Two calls can start a setup at the same moment, and adapters run without
 * transactions unless they are asked to. Nobody must keep a secret or codes
 * that are not the stored ones, so only one of the calls may answer:
 * - An account has one row: `userId` is unique. Of two calls that found no
 *   row, the database refuses the second.
 * - A row that was read is replaced only if it is still what was read.
 * - Last, the row is read again and has to hold the secret this call wrote.
 *
 * A database that has not been migrated to the unique `userId` yet can hold
 * two rows for an account after such a race, as it could before.
 *
 * @returns Whether the backup codes this call wrote are the stored ones. They
 * are not when new codes were asked for at the same moment: whoever asked was
 * shown those, and this call must show none. Its secret is the stored one all
 * the same, so that is no conflict.
 * @throws `SETUP_ALREADY_STARTED` (409) for the call whose secret is not the
 * stored one.
 */
async function writeSetup(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	userId: string,
	existing: TwoFactorTable | null,
	setup: Pick<TwoFactorTable, "secret" | "backupCodes" | "verified">,
) {
	const { adapter } = ctx.context;
	let id = existing?.id;
	if (existing) {
		await replaceRow(ctx, twoFactorTable, existing, setup);
	} else {
		const created = await adapter
			.create<Omit<TwoFactorTable, "id">, TwoFactorTable>({
				model: twoFactorTable,
				data: { ...setup, userId },
			})
			.catch(async (error: unknown) => {
				// Refused because another call's row is there now, or for a
				// reason of its own: only looking tells, whatever the adapter.
				const taken = await adapter.findOne<TwoFactorTable>({
					model: twoFactorTable,
					where: [{ field: "userId", value: userId }],
				});
				if (!taken) throw error;
				// A row that holds what this call wrote is this call's: the
				// write landed, and only its answer was lost.
				if (
					taken.secret !== setup.secret ||
					taken.backupCodes !== setup.backupCodes
				) {
					throw conflict();
				}
				return taken;
			});
		id = created.id;
	}
	const stored = id
		? await adapter.findOne<TwoFactorTable>({
				model: twoFactorTable,
				where: [{ field: "id", value: id }],
			})
		: null;
	if (stored?.secret !== setup.secret) throw conflict();
	return stored.backupCodes === setup.backupCodes;
}

/**
 * What enabling with `method: "passkey"` answers. The backup codes are there
 * when the call issued them, and left out when two-factor is on already and
 * the account holds some.
 */
type PasskeySetup = { method: "passkey"; backupCodes?: string[] };

/** What enabling an authenticator app answers. The codes: as above. */
type AppSetup = { method: "totp"; totpURI: string; backupCodes?: string[] };

/**
 * The identifier in a trusted-device cookie, `<proof>!<identifier>`, when the
 * proof is for this user: people who share a browser share the cookie.
 */
async function trustedDeviceOf(
	ctx: GenericEndpointContext,
	userId: string,
	cookie: string,
): Promise<string | null> {
	const [token, identifier] = cookie.split("!");
	if (!token || !identifier) return null;
	const trusted = await verifyWithSecrets(
		ctx.context.secretConfig,
		async (secret) =>
			constantTimeEqual(
				token,
				await createHMAC("SHA-256", "base64urlnopad").sign(
					secret,
					`${userId}!${identifier}`,
				),
			),
	);
	return trusted ? identifier : null;
}

/** The endpoints that renew a session for one factor: a password, or an emailed code. */
const ONE_FACTOR_RENEWALS = new Set([
	"/renew-session",
	"/email-otp/renew-session",
]);

export const twoFactor = <O extends TwoFactorOptions>(options?: O) => {
	const opts = {
		twoFactorTable: "twoFactor",
	};
	const trustDeviceMaxAge =
		options?.trustDeviceMaxAge ?? TRUST_DEVICE_COOKIE_MAX_AGE;
	const allowPasswordless = options?.allowPasswordless;
	const gatedSignInPaths = new Set<string>(
		options?.enforceOn === "credentials"
			? CREDENTIAL_SIGN_IN_PATHS
			: ALL_SIGN_IN_PATHS,
	);
	const backupCodeOptions = {
		storeBackupCodes: "encrypted",
		...options?.backupCodeOptions,
	} satisfies BackupCodeOptions;
	const totp = totp2fa({
		...options?.totpOptions,
		// The same issuer enrollment puts in the authenticator address.
		issuer: options?.issuer,
		allowPasswordless:
			options?.totpOptions?.allowPasswordless ?? allowPasswordless,
	});
	const backupCode = backupCode2fa({
		...backupCodeOptions,
		allowPasswordless:
			options?.backupCodeOptions?.allowPasswordless ?? allowPasswordless,
	});
	const otp = otp2fa(options?.otpOptions);
	const passwordSchema = z.string().meta({
		description: "User password",
	});
	const methodField = z.enum(["otp", "totp", "passkey"]).default("totp").meta({
		description:
			"The 2FA method to enable. 'totp' generates an authenticator app secret (requires verification). 'otp' enables email/SMS-based codes immediately. 'passkey' makes a passkey the account already has its second step.",
	});
	const issuerField = z
		.string()
		.meta({
			description: "Custom issuer for the TOTP URI",
		})
		.optional();
	const enableTwoFactorBodySchema = allowPasswordless
		? z.object({
				password: passwordSchema.optional(),
				method: methodField,
				issuer: issuerField,
			})
		: z.object({
				password: passwordSchema,
				method: methodField,
				issuer: issuerField,
			});
	const disableTwoFactorBodySchema = allowPasswordless
		? z.object({
				password: passwordSchema.optional(),
			})
		: z.object({
				password: passwordSchema,
			});

	return {
		id: "two-factor",
		version: PACKAGE_VERSION,
		endpoints: {
			...totp.endpoints,
			...otp.endpoints,
			...backupCode.endpoints,
			/**
			 * A server-only check of a code from the authenticator app, or a
			 * backup code, for a user whose first factor the caller has checked,
			 * in a flow that has no session and no two-factor cookie. It creates
			 * no session and sets no cookie. Wrong codes count toward the
			 * account's lockout, and a backup code is spent.
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.verifyTwoFactorCode`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#checking-a-code-without-a-session)
			 */
			verifyTwoFactorCode: verifyTwoFactorCodeEndpoint(
				opts.twoFactorTable,
				options?.totpOptions,
				backupCodeOptions,
			),
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/enable`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.enableTwoFactor`
			 *
			 * **client:**
			 * `authClient.twoFactor.enable`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#api-method-two-factor-enable)
			 */
			enableTwoFactor: createAuthEndpoint(
				"/two-factor/enable",
				{
					method: "POST",
					body: enableTwoFactorBodySchema,
					use: [sensitiveSessionMiddleware],
					metadata: {
						openapi: {
							summary: "Enable two factor authentication",
							description:
								"Enable two factor authentication. Pass method 'totp' (default) to set up an authenticator app (returns TOTP URI and backup codes), or 'otp' to enable email/SMS-based codes immediately.",
							responses: {
								200: {
									description: "Successful response",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: {
													method: {
														type: "string",
														enum: ["otp", "totp", "passkey"],
														description: "The 2FA method that was enabled.",
													},
													totpURI: {
														type: "string",
														description:
															"TOTP URI for authenticator app setup. Only present when method is 'totp'.",
													},
													backupCodes: {
														type: "array",
														items: {
															type: "string",
														},
														description:
															"Recovery backup codes. Present when the call issued them: left out for method 'otp', and when two-factor is on already and the account holds some.",
													},
												},
												required: ["method"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					const user = ctx.context.session.user as UserWithTwoFactor;
					const { password, issuer, method } = ctx.body;
					const requirePassword = await shouldRequirePassword(
						ctx,
						user.id,
						allowPasswordless,
					);
					if (requirePassword) {
						if (!password) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.INVALID_PASSWORD,
							);
						}
						const isPasswordValid = await validatePassword(ctx, {
							password,
							userId: user.id,
						});
						if (!isPasswordValid) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.INVALID_PASSWORD,
							);
						}
					} else {
						// No password stands for the person here, so the session has
						// to have signed in recently.
						assertFreshSession(ctx, ctx.context.session.session);
					}

					if (method === "otp" && !options?.otpOptions?.sendOTP) {
						throw APIError.from(
							"BAD_REQUEST",
							TWO_FACTOR_ERROR_CODES.OTP_NOT_CONFIGURED,
						);
					}
					if (method === "totp" && options?.totpOptions?.disable) {
						throw APIError.from(
							"BAD_REQUEST",
							TWO_FACTOR_ERROR_CODES.TOTP_NOT_CONFIGURED,
						);
					}

					// One change at a time to an account's two-factor: what is
					// decided below is read after the claim is taken.
					return withTwoFactorClaim(ctx, user.id, async (held, claim) => {
						if (method === "passkey") {
							if (!passkeySecondFactorEnabled(ctx)) {
								throw APIError.from(
									"BAD_REQUEST",
									TWO_FACTOR_ERROR_CODES.PASSKEY_NOT_CONFIGURED,
								);
							}
							// Without a passkey the account would ask for a step nobody can take.
							if (!(await hasPasskey(ctx, user.id, claim.removing))) {
								throw APIError.from(
									"BAD_REQUEST",
									TWO_FACTOR_ERROR_CODES.PASSKEY_NOT_REGISTERED,
								);
							}
							/**
							 * Nothing is turned on yet. The passkey plugin does that once
							 * the person has used the passkey (a signed-in
							 * `/two-factor/verify-passkey`), so two-factor cannot be
							 * enabled with a key nobody holds any more. What is issued
							 * here are the backup codes for the day the key is lost, in a
							 * row that has no authenticator app secret.
							 */
							const existing =
								await ctx.context.adapter.findOne<TwoFactorTable>({
									model: opts.twoFactorTable,
									where: [{ field: "userId", value: user.id }],
								});
							if (existing && (await twoFactorIsOn(ctx, user.id))) {
								// With two-factor on, the row's codes are the account's:
								// they stay, and are not shown again. Only an app setup
								// that was started and left gives way to this one.
								if (
									existing.secret !== BACKUP_CODES_ONLY &&
									existing.verified === false
								) {
									held();
									await changeSecret(ctx, opts.twoFactorTable, existing, {
										secret: BACKUP_CODES_ONLY,
										verified: false,
									});
								}
								const unchanged: PasskeySetup = { method: "passkey" };
								return ctx.json(unchanged);
							}
							const backupCodes = await generateBackupCodes(
								ctx.context.secretConfig,
								backupCodeOptions,
							);
							// Two-factor is off, so a row is a setup that was left:
							// this replaces it.
							held();
							const stored = await writeSetup(
								ctx,
								opts.twoFactorTable,
								user.id,
								existing,
								{
									secret: BACKUP_CODES_ONLY,
									backupCodes: backupCodes.encryptedBackupCodes,
									verified: false,
								},
							);
							// With other codes stored, whoever asked for those was
							// shown them, and the setup is there all the same.
							const started: PasskeySetup = {
								method: "passkey",
								...(stored && { backupCodes: backupCodes.backupCodes }),
							};
							return ctx.json(started);
						}

						if (method === "otp") {
							// Reads whether two-factor is on from the database itself.
							await discardUnfinishedEnrollment(
								ctx,
								opts.twoFactorTable,
								user.id,
								held,
							);
							held();
							const updatedUser = await claim.updateUser({
								twoFactorEnabled: true,
							});
							await renewSessionAfterChange(
								ctx,
								ctx.context.session.session,
								updatedUser,
							);
							return ctx.json({ method: "otp" as const });
						}

						const existingTwoFactor =
							await ctx.context.adapter.findOne<TwoFactorTable>({
								model: opts.twoFactorTable,
								where: [{ field: "userId", value: user.id }],
							});
						const isOn = await twoFactorIsOn(ctx, user.id);
						// A verified row without a secret holds backup codes only: an
						// authenticator app can still be added to it. And while
						// two-factor is off a row is a setup that was not finished,
						// such as one whose last write failed: it is started over.
						if (
							isOn &&
							existingTwoFactor &&
							existingTwoFactor.verified !== false &&
							existingTwoFactor.secret !== BACKUP_CODES_ONLY
						) {
							throw APIError.from(
								"BAD_REQUEST",
								TWO_FACTOR_ERROR_CODES.TOTP_ALREADY_ENABLED,
							);
						}
						const secret = generateRandomString(32);
						const encryptedSecret = await symmetricEncrypt({
							key: ctx.context.secretConfig,
							data: secret,
						});
						const verified = !!options?.skipVerificationOnEnable;
						// Either write comes before two-factor is turned on below: a
						// setup that loses to another call must leave nothing on.
						let backupCodes: string[] | undefined;
						held();
						if (isOn && existingTwoFactor) {
							// With two-factor on, the codes in the row are the ones
							// the person saved: they stay, and are not shown again.
							await changeSecret(ctx, opts.twoFactorTable, existingTwoFactor, {
								secret: encryptedSecret,
								verified,
							});
						} else {
							const issued = await generateBackupCodes(
								ctx.context.secretConfig,
								backupCodeOptions,
							);
							const stored = await writeSetup(
								ctx,
								opts.twoFactorTable,
								user.id,
								existingTwoFactor,
								{
									secret: encryptedSecret,
									backupCodes: issued.encryptedBackupCodes,
									verified,
								},
							);
							if (stored) backupCodes = issued.backupCodes;
						}
						if (options?.skipVerificationOnEnable) {
							held();
							const updatedUser = await claim.updateUser({
								twoFactorEnabled: true,
							});
							await renewSessionAfterChange(
								ctx,
								ctx.context.session.session,
								updatedUser,
							);
						}
						const totpURI = createOTP(secret, {
							digits: options?.totpOptions?.digits || 6,
							period: options?.totpOptions?.period,
						}).url(
							issuer || options?.issuer || ctx.context.appName,
							user.email,
						);
						const started: AppSetup = {
							method: "totp",
							totpURI,
							...(backupCodes && { backupCodes }),
						};
						return ctx.json(started);
					});
				},
			),
			/**
			 * ### Endpoint
			 *
			 * GET `/two-factor/list-methods`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.listTwoFactorMethods`
			 *
			 * **client:**
			 * `authClient.twoFactor.listMethods`
			 *
			 * The second steps the signed-in account has set up: what a sign-in
			 * held to the second step is answered with as `twoFactorMethods`.
			 * Empty while two-factor is off.
			 */
			listTwoFactorMethods: createAuthEndpoint(
				"/two-factor/list-methods",
				{
					method: "GET",
					use: [sessionMiddleware],
					metadata: {
						openapi: {
							summary: "List the account's second steps",
							description:
								"The second steps the signed-in account has set up. Empty while two-factor is off.",
							responses: {
								200: {
									description: "Successful response",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: {
													methods: {
														type: "array",
														items: {
															type: "string",
															enum: ["totp", "otp", "passkey"],
														},
													},
												},
												required: ["methods"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					const userId = ctx.context.session.user.id;
					// Asked of the database: the session's copy of the user can
					// lag behind the account.
					if (!(await twoFactorIsOn(ctx, userId))) {
						return ctx.json({ methods: [] });
					}
					const row = await ctx.context.adapter.findOne<TwoFactorTable>({
						model: opts.twoFactorTable,
						where: [{ field: "userId", value: userId }],
					});
					return ctx.json({ methods: await secondSteps(ctx, userId, row) });
				},
			),
			/**
			 * ### Endpoint
			 *
			 * POST `/two-factor/disable`
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.disableTwoFactor`
			 *
			 * **client:**
			 * `authClient.twoFactor.disable`
			 *
			 * @see [Read our docs to learn more.](https://entroauth.com/docs/plugins/2fa#api-method-two-factor-disable)
			 */
			disableTwoFactor: createAuthEndpoint(
				"/two-factor/disable",
				{
					method: "POST",
					body: disableTwoFactorBodySchema,
					// Disabling 2FA is a sensitive operation; require a DB-backed
					// session so a stale or replayed cookie-cache payload cannot
					// authorize it (defense in depth against the duplicate
					// Set-Cookie leak fixed in cookies/expireCookie).
					use: [sensitiveSessionMiddleware],
					metadata: {
						openapi: {
							summary: "Disable two factor authentication",
							description:
								"Use this endpoint to disable two factor authentication.",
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
					const user = ctx.context.session.user as UserWithTwoFactor;
					const { password } = ctx.body;
					const requirePassword = await shouldRequirePassword(
						ctx,
						user.id,
						allowPasswordless,
					);
					if (requirePassword) {
						if (!password) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.INVALID_PASSWORD,
							);
						}
						const isPasswordValid = await validatePassword(ctx, {
							password,
							userId: user.id,
						});
						if (!isPasswordValid) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.INVALID_PASSWORD,
							);
						}
					} else {
						// No password stands for the person here, so the session has
						// to have signed in recently.
						assertFreshSession(ctx, ctx.context.session.session);
					}
					// Under the account's claim: a setup must not be finished
					// between these two writes, which would leave two-factor on
					// with its row deleted.
					const updatedUser = await withTwoFactorClaim(
						ctx,
						user.id,
						(held, claim) =>
							turnTwoFactorOff(ctx, opts.twoFactorTable, user.id, held, claim),
					);
					await renewSessionAfterChange(
						ctx,
						ctx.context.session.session,
						updatedUser,
					);
					const disableTrustCookie = ctx.context.createAuthCookie(
						TRUST_DEVICE_COOKIE_NAME,
						{
							maxAge: trustDeviceMaxAge,
						},
					);
					const disableTrustValue = await getSignedCookie(
						ctx,
						disableTrustCookie.name,
					);
					// Somebody else may have trusted this browser: theirs is kept.
					const trustId =
						disableTrustValue &&
						(await trustedDeviceOf(ctx, user.id, disableTrustValue));
					if (trustId) {
						await ctx.context.internalAdapter.deleteVerificationByIdentifier(
							trustId,
						);
						expireCookie(ctx, disableTrustCookie);
					}
					return ctx.json({ status: true });
				},
			),
		},
		options: options as NoInfer<O>,
		init(ctx) {
			warnWhenLinkingIsClosed(ctx, gatedSignInPaths);
			return {
				options: {
					databaseHooks: {
						account: {
							create: {
								/**
								 * Signing in with a provider links it to the account
								 * its address matches, before the second step is asked
								 * for. On an account with two-factor on, that would add
								 * a way in on the provider's word alone: a sign-in that
								 * never passes the second step would still leave the
								 * provider linked.
								 *
								 * So where such a sign-in is held to the second step,
								 * it does not link. The person signs in a way that is
								 * linked already, and links the provider from the
								 * account, which a session that passed the second step
								 * may do. Linking asked for from a session is untouched.
								 */
								async before(account, context) {
									// The mark first: this also runs where a new user
									// is made, inside its transaction.
									if (
										!context ||
										getImplicitAccountLink(context.context) !==
											account.userId ||
										!gatedSignInPaths.has(context.path ?? "")
									) {
										return;
									}
									if (await twoFactorIsOn(context, account.userId)) {
										throw APIError.from(
											"FORBIDDEN",
											TWO_FACTOR_ERROR_CODES.PROVIDER_NOT_LINKED,
										);
									}
								},
							},
						},
						session: {
							update: {
								/**
								 * No session of an account with two-factor on is given a
								 * new token by an endpoint that checked one factor. This
								 * runs inside the renewal, with the session the endpoint
								 * itself resolved, so it does not depend on the order of
								 * anyone's hooks.
								 */
								async before(session, context) {
									if (!context || !("token" in session)) return;
									if (!ONE_FACTOR_RENEWALS.has(context.path ?? "")) return;
									const userId = context.context.session?.user.id;
									if (userId && (await twoFactorIsOn(context, userId))) {
										throw APIError.from(
											"FORBIDDEN",
											TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED,
										);
									}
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
					/**
					 * The endpoints that renew a session for one factor alone: the
					 * account's password, or a code sent to its address. An
					 * account with two-factor on signs in with two, so one must
					 * not make its session fresh. It checks a code of its second
					 * step instead, which renews the session as well.
					 *
					 * Refused here before the password or the code is looked at, so
					 * the answer does not say whether it was right. A session that
					 * another plugin's hook has yet to put in the cookie (a bearer
					 * token) is not seen here; the session hook in `init` is what
					 * holds in every case.
					 */
					matcher: (context) => ONE_FACTOR_RENEWALS.has(context.path ?? ""),
					handler: createAuthMiddleware(async (ctx) => {
						const token = await getSignedCookie(
							ctx,
							ctx.context.authCookies.sessionToken.name,
						);
						if (!token) return;
						const session =
							await ctx.context.internalAdapter.findSession(token);
						// From the database: a session can lag behind it.
						if (session && (await twoFactorIsOn(ctx, session.user.id))) {
							throw APIError.from(
								"FORBIDDEN",
								TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED,
							);
						}
					}),
				},
			],
			after: [
				asSignInGate({
					matcher(context) {
						return gatedSignInPaths.has(context.path ?? "");
					},
					handler: createAuthMiddleware(async (ctx) => {
						const data = ctx.context.newSession;
						if (!data) {
							return;
						}

						if (!data?.user.twoFactorEnabled) {
							return;
						}

						const trustDeviceCookieAttrs = ctx.context.createAuthCookie(
							TRUST_DEVICE_COOKIE_NAME,
							{
								maxAge: trustDeviceMaxAge,
							},
						);
						// Check for trust device cookie
						const trustDeviceCookie = await getSignedCookie(
							ctx,
							trustDeviceCookieAttrs.name,
						);

						if (trustDeviceCookie) {
							const trustIdentifier = await trustedDeviceOf(
								ctx,
								data.user.id,
								trustDeviceCookie,
							);
							if (trustIdentifier) {
								// HMAC is valid. Consuming the server-side record, rather
								// than reading and then deleting it, lets only one sign-in
								// skip the second factor with it; an expired record comes
								// back as null.
								const verificationRecord =
									await ctx.context.internalAdapter.consumeVerificationValue(
										trustIdentifier,
									);
								if (
									verificationRecord &&
									verificationRecord.value === data.user.id
								) {
									const newTrustIdentifier = `trust-device-${generateRandomString(32)}`;
									const newToken = await createHMAC(
										"SHA-256",
										"base64urlnopad",
									).sign(
										ctx.context.secret,
										`${data.user.id}!${newTrustIdentifier}`,
									);
									const trustRecord =
										await ctx.context.internalAdapter.createVerificationValue({
											value: data.user.id,
											identifier: newTrustIdentifier,
											expiresAt: new Date(
												Date.now() + trustDeviceMaxAge * 1000,
											),
										});
									// A vetoed record leaves the device untrusted from now on.
									if (!trustRecord) {
										expireCookie(ctx, trustDeviceCookieAttrs);
										return;
									}
									const newTrustDeviceCookie = ctx.context.createAuthCookie(
										TRUST_DEVICE_COOKIE_NAME,
										{
											maxAge: trustDeviceMaxAge,
										},
									);
									await ctx.setSignedCookie(
										newTrustDeviceCookie.name,
										`${newToken}!${newTrustIdentifier}`,
										ctx.context.secret,
										trustDeviceCookieAttrs.attributes,
									);
									return;
								}
							}
							expireCookie(ctx, trustDeviceCookieAttrs);
						}

						/**
						 * Remove the session cookie set by the credential sign-in.
						 *
						 * The credential handler already created a session and set
						 * `ctx.context.newSession`. Since 2FA is still pending, that
						 * session is deleted here and `newSession` is reset to `null`
						 * so downstream hooks don't observe a session that no longer
						 * exists. Hooks that read `ctx.context.newSession` after a
						 * sign-in must therefore null-check it: it is `null` while a
						 * 2FA challenge is in flight (no authenticated session yet).
						 */
						deleteSessionCookie(ctx, true);
						await ctx.context.internalAdapter.deleteSession(data.session.token);
						ctx.context.setNewSession(null);
						setPendingSecondFactorUser(ctx.context, data.user.id);
						const maxAge = options?.twoFactorCookieMaxAge ?? 10 * 60; // 10 minutes
						const twoFactorCookie = ctx.context.createAuthCookie(
							TWO_FACTOR_COOKIE_NAME,
							{
								maxAge,
							},
						);
						const identifier = `2fa-${generateRandomString(20)}`;
						const expiresAt = new Date(Date.now() + maxAge * 1000);
						// A sign-in by a link, a code or a provider checked none.
						const password =
							ctx.context.sessionCookieRecord?.verifiedPassword ??
							(
								await ctx.context.internalAdapter.findCredentialAccount(
									data.user.id,
								)
							)?.password;
						const challenge =
							await ctx.context.internalAdapter.createVerificationValue({
								// A new password ends it: the old one led here.
								value: await bindToPassword(
									ctx.context,
									data.user.id,
									password,
								),
								identifier,
								expiresAt,
							});
						if (!challenge) {
							throw APIError.from(
								"INTERNAL_SERVER_ERROR",
								BASE_ERROR_CODES.FAILED_TO_CREATE_VERIFICATION,
							);
						}
						const userTwoFactor =
							await ctx.context.adapter.findOne<TwoFactorTable>({
								model: opts.twoFactorTable,
								where: [
									{
										field: "userId",
										value: data.user.id,
									},
								],
							});
						// Per-challenge attempt counter, consumed atomically by
						// verify-totp and verify-backup-code as the race gate so a
						// concurrent burst cannot exceed the budget.
						const attemptCounter =
							await ctx.context.internalAdapter.createVerificationValue({
								value: "0",
								identifier: `2fa-attempts-${identifier}`,
								expiresAt,
							});
						// Only TOTP and backup codes, which need a twoFactor row, use the
						// counter. OTP tracks attempts in its own record.
						if (!attemptCounter && userTwoFactor) {
							await ctx.context.internalAdapter.deleteVerificationByIdentifier(
								identifier,
							);
							throw APIError.from(
								"INTERNAL_SERVER_ERROR",
								BASE_ERROR_CODES.FAILED_TO_CREATE_VERIFICATION,
							);
						}
						await ctx.setSignedCookie(
							twoFactorCookie.name,
							identifier,
							ctx.context.secret,
							twoFactorCookie.attributes,
						);
						const twoFactorMethods = await secondSteps(
							ctx,
							data.user.id,
							userTwoFactor,
						);

						/**
						 * A way in that answers with a redirect (a provider's callback, a
						 * magic link) keeps it, since a browser is following it: the
						 * address it leads to is marked instead, for the page there to
						 * ask for the second step.
						 */
						const location = ctx.context.responseHeaders?.get("location");
						const returned = ctx.context.returned;
						// A JSON answer can carry a Location header too (a password
						// sign-in given a callbackURL); only a redirect is one.
						if (
							location &&
							isAPIError(returned) &&
							returned.status === "FOUND"
						) {
							ctx.setHeader(
								"location",
								appendQueryParams(
									location,
									new URLSearchParams({
										[TWO_FACTOR_REDIRECT_PARAM]: "true",
										[TWO_FACTOR_METHODS_PARAM]: twoFactorMethods.join(","),
									}),
								),
							);
							return;
						}

						return ctx.json({
							twoFactorRedirect: true,
							twoFactorMethods,
							// Backup codes are not a method of their own, and not every
							// account has them: only one with an app or a passkey setup.
							twoFactorBackupCodes: !!userTwoFactor,
						});
					}),
				}),
				{
					/**
					 * A sign-in left at its second step is given up when this
					 * browser gets a session in another way. Its challenge would
					 * be taken for what a code is sent for, and not the session.
					 */
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						const challenge = ctx.context.createAuthCookie(
							TWO_FACTOR_COOKIE_NAME,
						);
						// A call the server makes without the browser's headers cannot
						// say whether there is one.
						const canTell = !!(ctx.headers ?? ctx.request);
						if (canTell && !ctx.getCookie(challenge.name)) return;
						const set = parseSetCookieHeader(
							ctx.context.responseHeaders?.get("set-cookie") ?? "",
						);
						const { name } = ctx.context.authCookies.sessionToken;
						const token = set.get(name)?.value.split(".")[0];
						const isNew =
							!!token && token !== ctx.getCookie(name)?.split(".")[0];
						if (isNew && !set.has(challenge.name)) expireCookie(ctx, challenge);
					}),
				},
			],
		},
		schema: mergeSchema(schema, {
			...options?.schema,
			twoFactor: {
				...options?.schema?.twoFactor,
				...(options?.twoFactorTable
					? { modelName: options.twoFactorTable }
					: {}),
			},
		}),
		rateLimit: [
			{
				// The tight limit is for the paths that take a code or a password.
				// Listing the account's steps is a read a page makes on every
				// load; it keeps the limit every other path has.
				pathMatcher(path) {
					return (
						path.startsWith("/two-factor/") &&
						path !== "/two-factor/list-methods"
					);
				},
				window: 10,
				max: 3,
			},
		],
		$ERROR_CODES: TWO_FACTOR_ERROR_CODES,
	} satisfies EntroAuthPlugin;
};

export * from "./client";
export * from "./types";
