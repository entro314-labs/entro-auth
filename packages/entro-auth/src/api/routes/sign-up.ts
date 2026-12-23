import type { EntroAuthOptions } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import {
	queueAfterTransactionHook,
	runWithTransaction,
} from "@entro-auth/core/context";
import { isDevelopment } from "@entro-auth/core/env";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { generateId } from "@entro-auth/core/utils/id";
import * as z from "zod";
import { setSessionCookie } from "../../cookies";
import { parseUserInput } from "../../db";
import { buildSyntheticUserOutput, parseUserOutput } from "../../db/schema";
import { assertUserImage } from "../../db/user-image";
import type { AdditionalUserFieldsInput, User } from "../../types";
import { assertCredentialLinkAuthority } from "../../utils/credential-link";
import { isAPIError } from "../../utils/is-api-error";
import {
	assertPasswordNotTooLong,
	assertPasswordNotTooShort,
} from "../../utils/password";
import { safeCloneRequest } from "../../utils/request";
import { formCsrfMiddleware } from "../middlewares/origin-check";
import { createEmailVerificationToken } from "./email-verification";

const signUpEmailBodySchema = z
	.object({
		name: z.string(),
		email: z.email(),
		password: z.string().nonempty(),
		image: z.string().optional(),
		callbackURL: z.string().optional(),
		rememberMe: z.boolean().optional(),
	})
	.and(z.record(z.string(), z.any()));

export const signUpEmail = <O extends EntroAuthOptions>() =>
	createAuthEndpoint(
		"/sign-up/email",
		{
			method: "POST",
			operationId: "signUpWithEmailAndPassword",
			use: [formCsrfMiddleware],
			body: signUpEmailBodySchema,
			cloneRequest: true,
			metadata: {
				allowedMediaTypes: [
					"application/x-www-form-urlencoded",
					"application/json",
				],
				$Infer: {
					body: {} as {
						name: string;
						email: string;
						password: string;
						image?: string | undefined;
						callbackURL?: string | undefined;
						rememberMe?: boolean | undefined;
					} & AdditionalUserFieldsInput<O>,
					returned: {} as {
						token: string | null;
						user: User<O["user"], O["plugins"]>;
					},
				},
				openapi: {
					operationId: "signUpWithEmailAndPassword",
					description: "Sign up a user using email and password",
					requestBody: {
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										name: {
											type: "string",
											description: "The name of the user",
										},
										email: {
											type: "string",
											description: "The email of the user",
										},
										password: {
											type: "string",
											description: "The password of the user",
										},
										image: {
											type: "string",
											description: "The profile image URL of the user",
										},
										callbackURL: {
											type: "string",
											description:
												"The URL to use for email verification callback",
										},
										rememberMe: {
											type: "boolean",
											description:
												"If this is false, the session will not be remembered. Default is `true`.",
										},
									},
									required: ["name", "email", "password"],
								},
							},
						},
					},
					responses: {
						"200": {
							description: "Successfully created user",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											token: {
												type: "string",
												nullable: true,
												description: "Authentication token for the session",
											},
											user: {
												type: "object",
												properties: {
													id: {
														type: "string",
														description: "The unique identifier of the user",
													},
													email: {
														type: "string",
														format: "email",
														description: "The email address of the user",
													},
													name: {
														type: "string",
														description: "The name of the user",
													},
													image: {
														type: "string",
														format: "uri",
														nullable: true,
														description: "The profile image URL of the user",
													},
													emailVerified: {
														type: "boolean",
														description: "Whether the email has been verified",
													},
													createdAt: {
														type: "string",
														format: "date-time",
														description: "When the user was created",
													},
													updatedAt: {
														type: "string",
														format: "date-time",
														description: "When the user was last updated",
													},
												},
												required: [
													"id",
													"email",
													"name",
													"emailVerified",
													"createdAt",
													"updatedAt",
												],
											},
										},
										required: ["user"], // token is optional
									},
								},
							},
						},
						"422": {
							description:
								"Unprocessable Entity. User already exists or failed to create user.",
							content: {
								"application/json": {
									schema: {
										type: "object",
										properties: {
											message: {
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
			return runWithTransaction(ctx.context.adapter, async () => {
				if (
					!ctx.context.options.emailAndPassword?.enabled ||
					ctx.context.options.emailAndPassword?.disableSignUp
				) {
					throw APIError.from("BAD_REQUEST", {
						message: "Email and password sign up is not enabled",
						code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
					});
				}
				const body = ctx.body as any as User & {
					password: string;
					callbackURL?: string | undefined;
					rememberMe?: boolean | undefined;
				} & {
					[key: string]: any;
				};
				const {
					name,
					email,
					password,
					image,
					callbackURL: _callbackURL,
					rememberMe,
					...rest
				} = body;
				const isValidEmail = z.email().safeParse(email);

				if (!isValidEmail.success) {
					throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_EMAIL);
				}

				if (!password || typeof password !== "string") {
					throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_PASSWORD);
				}

				assertPasswordNotTooShort(ctx, password);
				assertPasswordNotTooLong(ctx, password);
				const shouldSendVerificationEmail =
					ctx.context.options.emailVerification?.sendOnSignUp ??
					ctx.context.options.emailAndPassword.requireEmailVerification;
				const sendVerificationEmail =
					ctx.context.options.emailVerification?.sendVerificationEmail;
				// Before a user is made: a verification link is sent only on a
				// base URL that was configured.
				if (shouldSendVerificationEmail && sendVerificationEmail) {
					assertCredentialLinkAuthority(ctx.context);
				}
				// Before anything that depends on whether the address is taken, so
				// the answer to a refused picture says nothing about the address.
				assertUserImage(ctx.context.options, { image });
				const shouldReturnGenericDuplicateResponse =
					ctx.context.options.emailAndPassword.requireEmailVerification ||
					ctx.context.options.emailAndPassword.autoSignIn === false;
				const shouldSkipAutoSignIn =
					ctx.context.options.emailAndPassword.autoSignIn === false ||
					shouldReturnGenericDuplicateResponse;
				const additionalUserFields = parseUserInput(
					ctx.context.options,
					rest,
					"create",
				);
				const normalizedEmail = email.toLowerCase();

				// The opaque success returned when an email already exists. Reused
				// for gate rejections under the same mode so that an existing email
				// and a policy-rejected one are indistinguishable from a fresh
				// sign-up, closing an account-enumeration channel.
				const buildGenericDuplicateResponse = () => {
					const now = new Date();
					const generatedId =
						ctx.context.generateId({ model: "user" }) || generateId();
					const coreFields = {
						name,
						email: normalizedEmail,
						emailVerified: false,
						image: image ?? null,
						createdAt: now,
						updatedAt: now,
					};

					const customSyntheticUser =
						ctx.context.options.emailAndPassword?.customSyntheticUser;

					let syntheticUser: Record<string, unknown>;
					if (customSyntheticUser) {
						// Extract only user-defined additionalFields (not plugin fields)
						const additionalFieldKeys = Object.keys(
							ctx.context.options.user?.additionalFields ?? {},
						);
						const additionalFields: Record<string, unknown> = {};
						for (const key of additionalFieldKeys) {
							if (key in additionalUserFields) {
								additionalFields[key] = additionalUserFields[key];
							}
						}
						const customResult = customSyntheticUser({
							coreFields,
							additionalFields,
							id: generatedId,
						});
						syntheticUser = buildSyntheticUserOutput(
							ctx.context.options,
							customResult,
						);
					} else {
						syntheticUser = buildSyntheticUserOutput(ctx.context.options, {
							...coreFields,
							...additionalUserFields,
							id: generatedId,
						});
					}

					return ctx.json({
						token: null,
						user: parseUserOutput(
							ctx.context.options,
							syntheticUser as User,
						) as User<O["user"], O["plugins"]>,
					});
				};

				const queueVerificationEmail = async (user: User) => {
					if (!shouldSendVerificationEmail || !sendVerificationEmail) {
						return;
					}
					// The transaction can roll back or, on MongoDB, run again, so the
					// email waits for the commit. The token is minted then, so the wait
					// doesn't use up its expiry. A throw after the commit is logged.
					const callbackURL = body.callbackURL
						? encodeURIComponent(body.callbackURL)
						: encodeURIComponent("/");
					const request = safeCloneRequest(ctx.request);
					await queueAfterTransactionHook(
						async () => {
							const token = await createEmailVerificationToken(
								ctx.context.secret,
								user.email,
								undefined,
								ctx.context.options.emailVerification?.expiresIn,
								{ userId: user.id },
							);
							const url = `${ctx.context.baseURL}/verify-email?token=${token}&callbackURL=${callbackURL}`;
							await ctx.context.runInBackgroundOrAwait(
								sendVerificationEmail({ user, url, token }, request),
							);
						},
						{
							onError: (error) =>
								ctx.context.logger.error(
									"Failed to send the sign-up verification email",
									error,
								),
						},
					);
				};

				const dbUser =
					await ctx.context.internalAdapter.findUserByEmail(normalizedEmail);
				if (dbUser?.user) {
					ctx.context.logger.info(
						`Sign-up attempt for existing email: ${email}`,
					);
					if (shouldReturnGenericDuplicateResponse) {
						const unconfirmed =
							!dbUser.user.emailVerified &&
							ctx.context.options.emailAndPassword.requireEmailVerification;
						const pending = unconfirmed
							? await ctx.context.internalAdapter.findCredentialAccount(
									dbUser.user.id,
								)
							: null;
						if (pending?.password) {
							/**
							 * An address nobody has confirmed, signed up for again. Its
							 * pending password proves nothing about who holds the address,
							 * and the two sign-ups may be two people, of whom at most one
							 * owns it. The password stays only while they agree on it;
							 * otherwise the account keeps none, so whoever confirms the
							 * address inherits no password another party chose, and sets
							 * their own by resetting it. An account that cannot sign in
							 * before it is confirmed loses nothing else by this.
							 *
							 * Checking the password costs what hashing one does, which keeps
							 * this answer as slow as a new sign-up's.
							 */
							const agrees = await ctx.context.password.verify({
								hash: pending.password,
								password,
							});
							if (!agrees) {
								await ctx.context.internalAdapter.deleteAccount(pending.id);
							}
						} else {
							/**
							 * Hash the password to reduce timing differences
							 * between existing and non-existing emails.
							 */
							await ctx.context.password.hash(password);
						}
						if (unconfirmed) {
							// The address's owner may be the one signing up now: they are
							// sent the verification a new sign-up would get.
							await queueVerificationEmail(dbUser.user);
						}
						const onExistingUserSignUp =
							ctx.context.options.emailAndPassword?.onExistingUserSignUp;
						if (onExistingUserSignUp) {
							const request = safeCloneRequest(ctx.request);
							await queueAfterTransactionHook(
								async () => {
									await ctx.context.runInBackgroundOrAwait(
										onExistingUserSignUp({ user: dbUser.user }, request),
									);
								},
								{
									onError: (error) =>
										ctx.context.logger.error(
											"Failed to run onExistingUserSignUp after sign-up",
											error,
										),
								},
							);
						}
						return buildGenericDuplicateResponse();
					}
					throw APIError.from(
						"UNPROCESSABLE_ENTITY",
						BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL,
					);
				}
				/**
				 * Hash the password
				 *
				 * This is done prior to creating the user
				 * to ensure that any plugin that
				 * may break the hashing should break
				 * before the user is created.
				 */
				const hash = await ctx.context.password.hash(password);
				let createdUser: User;
				try {
					createdUser = await ctx.context.internalAdapter.createUser(
						{
							email: normalizedEmail,
							name,
							image,
							...additionalUserFields,
							emailVerified: false,
						},
						{ method: "email-password" },
					);
					if (!createdUser) {
						throw APIError.from(
							"BAD_REQUEST",
							BASE_ERROR_CODES.FAILED_TO_CREATE_USER,
						);
					}
				} catch (e) {
					if (isAPIError(e)) {
						// Under generic-duplicate mode, a gate rejection (403) returns the
						// same opaque success as an existing email to prevent account
						// enumeration.
						if (e.statusCode === 403 && shouldReturnGenericDuplicateResponse) {
							return buildGenericDuplicateResponse();
						}
						throw e;
					}
					if (isDevelopment()) {
						ctx.context.logger.error("Failed to create user", e);
					}
					ctx.context.logger?.error("Failed to create user", e);
					throw APIError.from(
						"UNPROCESSABLE_ENTITY",
						BASE_ERROR_CODES.FAILED_TO_CREATE_USER,
					);
				}
				if (!createdUser) {
					throw APIError.from(
						"UNPROCESSABLE_ENTITY",
						BASE_ERROR_CODES.FAILED_TO_CREATE_USER,
					);
				}
				await ctx.context.internalAdapter.linkAccount({
					userId: createdUser.id,
					providerId: "credential",
					accountId: createdUser.id,
					password: hash,
				});
				await queueVerificationEmail(createdUser);

				if (shouldSkipAutoSignIn) {
					return ctx.json({
						token: null,
						user: parseUserOutput(ctx.context.options, createdUser) as User<
							O["user"],
							O["plugins"]
						>,
					});
				}

				const session = await ctx.context.internalAdapter.createSession(
					createdUser.id,
					rememberMe === false,
					undefined,
					undefined,
					{ deferSecondaryStorageWrites: true },
				);
				if (!session) {
					throw APIError.from(
						"BAD_REQUEST",
						BASE_ERROR_CODES.FAILED_TO_CREATE_SESSION,
					);
				}
				await setSessionCookie(
					ctx,
					{
						session,
						user: createdUser,
					},
					rememberMe === false,
				);
				return ctx.json({
					token: session.token,
					user: parseUserOutput(ctx.context.options, createdUser) as User<
						O["user"],
						O["plugins"]
					>,
				});
			});
		},
	);
