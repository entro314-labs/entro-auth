import type { GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError } from "@entro-auth/core/error";
import { base64 } from "@entro-auth/core/utils/base64";
import type {
	AuthenticationResponseJSON,
	AuthenticatorTransport,
} from "@simplewebauthn/server";
import {
	generateAuthenticationOptions,
	verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { getSignedCookie } from "entro-auth/cookies";
import { generateRandomString } from "entro-auth/crypto";
import { parseUserOutput } from "entro-auth/db";
import type {
	TwoFactorClaim,
	TwoFactorTable,
} from "entro-auth/plugins/two-factor";
import {
	assertTwoFactorNotLocked,
	BACKUP_CODES_ONLY,
	DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS,
	recordTwoFactorFailure,
	renewSessionAfterChange,
	requireSessionField,
	resetTwoFactorFailures,
	TWO_FACTOR_ERROR_CODES,
	twoFactorIsOn,
	verifyTwoFactor,
	withTwoFactorClaim,
} from "entro-auth/plugins/two-factor";
import type { Session } from "entro-auth/types";
import * as z from "zod";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { RequiredPassKeyOptions, StoredChallengeValue } from "./routes";
import { expectedOriginUnavailable, resolveExtensions } from "./routes";
import { isPasskeyBeingRemoved } from "./second-factor-guard";
import type { Passkey } from "./types";
import { getExpectedOrigins, getRpID } from "./utils";

const twoFactorTable = "twoFactor";

/**
 * The second step belongs to the two-factor plugin: it holds the challenge a
 * password sign in left pending, its attempt cap and the account lockout. These
 * routes only add a way to answer it.
 */
function assertSecondFactorOffered(
	ctx: GenericEndpointContext,
	opts: RequiredPassKeyOptions,
) {
	if (!opts.secondFactor || !ctx.context.getPlugin("two-factor")) {
		throw APIError.from(
			"BAD_REQUEST",
			TWO_FACTOR_ERROR_CODES.PASSKEY_NOT_CONFIGURED,
		);
	}
}

const baseURLOf = (ctx: GenericEndpointContext) =>
	typeof ctx.context.options.baseURL === "string"
		? ctx.context.options.baseURL
		: undefined;

/**
 * ### Endpoint
 *
 * GET `/two-factor/passkey-options`
 *
 * ### API Methods
 *
 * **server:**
 * `auth.api.generatePasskeySecondFactorOptions`
 *
 * **client:**
 * `authClient.passkey.verifySecondFactor` calls it and the verification.
 */
export const generatePasskeySecondFactorOptions = (
	opts: RequiredPassKeyOptions,
	{ maxAgeInSeconds }: { maxAgeInSeconds: number },
) =>
	createAuthEndpoint(
		"/two-factor/passkey-options",
		{
			method: "GET",
			query: z
				.object({
					requireSession: z
						.union([z.boolean(), z.stringbool()])
						.meta({
							description:
								"If true, the options are for the signed-in account, and a pending sign-in in the request is ignored",
						})
						.optional(),
				})
				.optional(),
			metadata: {
				openapi: {
					operationId: "passkeyGenerateSecondFactorOptions",
					description:
						"Generate the options for answering a pending two-factor challenge with a passkey",
				},
			},
		},
		async (ctx) => {
			assertSecondFactorOffered(ctx, opts);
			// Throws unless a password sign in left a challenge pending, or the
			// request is signed in.
			const { session } = await verifyTwoFactor(ctx, ctx.query);
			const userId = session.user.id;
			const passkeys = await ctx.context.adapter.findMany<Passkey>({
				model: "passkey",
				where: [{ field: "userId", value: userId }],
			});
			if (passkeys.length === 0) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.PASSKEY_NOT_REGISTERED,
				);
			}
			const options = await generateAuthenticationOptions({
				rpID: getRpID(opts, baseURLOf(ctx)),
				userVerification:
					opts.authenticatorSelection?.userVerification ?? "preferred",
				extensions: await resolveExtensions(
					opts.authentication?.extensions,
					ctx,
				),
				// Only this account's keys: the second step is not a way to pick one.
				allowCredentials: passkeys.map((passkey) => ({
					id: passkey.credentialID,
					transports: passkey.transports?.split(
						",",
					) as AuthenticatorTransport[],
				})),
			});
			const verificationToken = generateRandomString(32);
			const webAuthnCookie = ctx.context.createAuthCookie(
				opts.advanced.webAuthnChallengeCookie,
			);
			await ctx.setSignedCookie(
				webAuthnCookie.name,
				verificationToken,
				ctx.context.secret,
				{ ...webAuthnCookie.attributes, maxAge: maxAgeInSeconds },
			);
			await ctx.context.internalAdapter.createVerificationValue({
				identifier: verificationToken,
				value: JSON.stringify({
					type: "second-factor",
					expectedChallenge: options.challenge,
					userData: { id: userId },
				} satisfies StoredChallengeValue),
				expiresAt: new Date(Date.now() + maxAgeInSeconds * 1000),
			});
			return ctx.json(options, { status: 200 });
		},
	);

/**
 * Checks a WebAuthn assertion against the challenge issued for this user.
 *
 * @returns The passkey and its new counter, or `null` when the assertion does
 * not answer that challenge with one of this user's passkeys. Anything else it
 * throws is a server fault, which must not cost the person an attempt.
 */
async function checkAssertion(
	ctx: GenericEndpointContext,
	opts: RequiredPassKeyOptions,
	userId: string,
	response: AuthenticationResponseJSON | undefined,
) {
	const expectedOrigin = getExpectedOrigins(
		opts,
		ctx,
		response?.response?.clientDataJSON,
	);
	if (!expectedOrigin) throw expectedOriginUnavailable(ctx);
	if (expectedOrigin.length === 0 || !response) return null;

	const webAuthnCookie = ctx.context.createAuthCookie(
		opts.advanced.webAuthnChallengeCookie,
	);
	const verificationToken = await getSignedCookie(ctx, webAuthnCookie.name);
	if (!verificationToken) return null;
	// Consumed whatever follows: a WebAuthn challenge is answered once.
	const stored =
		await ctx.context.internalAdapter.consumeVerificationValue(
			verificationToken,
		);
	if (!stored) return null;
	const challenge: StoredChallengeValue = JSON.parse(stored.value);
	if (challenge.type !== "second-factor" || challenge.userData.id !== userId) {
		return null;
	}

	const passkey = await ctx.context.adapter.findOne<Passkey>({
		model: "passkey",
		// By account as well as by id: credential ids are not unique, so another
		// account could register this one and shadow the real key.
		where: [
			{ field: "credentialID", value: response.id },
			{ field: "userId", value: userId },
		],
	});
	// Someone else's key proves who they are, not who is signing in here, and
	// one whose removal is pending proves nothing.
	if (!passkey || passkey.userId !== userId) return null;
	if (await isPasskeyBeingRemoved(ctx, passkey)) return null;

	const verification = await verifyAuthenticationResponse({
		response,
		expectedChallenge: challenge.expectedChallenge,
		expectedOrigin,
		expectedRPID: getRpID(opts, baseURLOf(ctx)),
		credential: {
			id: passkey.credentialID,
			publicKey: base64.decode(passkey.publicKey),
			counter: passkey.counter,
			transports: passkey.transports?.split(",") as AuthenticatorTransport[],
		},
		requireUserVerification:
			opts.authenticatorSelection?.userVerification === "required",
	}).catch((error: unknown) => {
		// The library throws for an assertion that does not verify.
		ctx.context.logger.debug("Passkey second factor did not verify", error);
		return null;
	});
	if (!verification?.verified) return null;
	return { passkey, verification };
}

/**
 * Finishes a setup that `twoFactor.enable({ method: "passkey" })` left pending,
 * now that the signed-in person has used a passkey of the account.
 *
 * Only that kind of setup: a row with backup codes and no authenticator app
 * secret. A pending authenticator app is proved by its own code, and a passkey
 * must not vouch for it. A finished one, on an account that has two-factor
 * on, leaves nothing to finish.
 *
 * It is a change to the account's two-factor, made under the claim its caller
 * holds, which starting a setup, turning two-factor off and removing a passkey
 * take too. So what is read here still holds when it is written: the row is
 * the setup that was started, and the passkey that is counted is still there
 * when two-factor is on. Nothing has to be undone.
 * - Whether two-factor is on is read from the database, not from the session.
 * - The mark is a step taken once, from unfinished to finished. A row that
 *   was finished and left behind with two-factor off is not finished again:
 *   `enable`, which asks for the password, starts over.
 *
 * @param twoFactor - The account's row, read after the claim was taken.
 * @param held - The early stop of that claim, called before each write.
 * @param claim - That claim: whether two-factor is on is written through it.
 * @returns The renewed session when this turned two-factor on, as the other
 * methods renew it; `"finished"` when two-factor was on already and the setup
 * is in place; nothing when there is no passkey setup to finish.
 */
async function finishPasskeySetup(
	ctx: GenericEndpointContext,
	session: Session,
	twoFactor: TwoFactorTable | null,
	held: () => void,
	claim: TwoFactorClaim,
) {
	if (!twoFactor) return null;
	const { adapter } = ctx.context;
	const isOn = await twoFactorIsOn(ctx, session.userId);
	if (twoFactor.secret !== BACKUP_CODES_ONLY) {
		// An authenticator app. One that was proved, on an account that has
		// two-factor on, leaves nothing to finish: the account holds its
		// backup codes, and a passkey of it takes the second step already.
		// That is what `enable` answers there, and nothing is written. One
		// that was not proved is proved by its own code.
		return isOn && twoFactor.verified !== false ? "finished" : null;
	}
	if (twoFactor.verified !== false) return isOn ? "finished" : null;
	if (!isOn) {
		// One whose removal the claim announces may be gone at any moment:
		// it does not count.
		const passkeys = await adapter.count({
			model: "passkey",
			where: [
				{ field: "userId", value: session.userId },
				...(claim.removing
					? [{ field: "id", operator: "ne" as const, value: claim.removing }]
					: []),
			],
		});
		if (passkeys === 0) {
			throw APIError.from("BAD_REQUEST", PASSKEY_ERROR_CODES.PASSKEY_NOT_FOUND);
		}
	}
	held();
	// Guarded on what was read all the same: where the claim keeps nobody
	// out, of two calls one marks it.
	const marked = await adapter.incrementOne<TwoFactorTable>({
		model: twoFactorTable,
		where: [
			{ field: "id", value: twoFactor.id },
			{ field: "secret", value: BACKUP_CODES_ONLY },
			// A setup that was started over has other codes: it is not the
			// one this passkey step was sent for.
			{ field: "backupCodes", value: twoFactor.backupCodes },
			{ field: "verified", value: false },
		],
		increment: {},
		set: { verified: true },
	});
	if (!marked) return null;
	if (isOn) return "finished";
	// If this fails, the row is finished with two-factor off: not turned back,
	// since a write that reported a failure may have landed.
	held();
	// Written through the claim: if a removal of the passkey that was counted
	// took the account over meanwhile, this changes nothing.
	const user = await claim.updateUser({ twoFactorEnabled: true });
	const renewed = await renewSessionAfterChange(ctx, session, user);
	return {
		token: renewed.token,
		user: parseUserOutput(ctx.context.options, user),
	};
}

const verifyPasskeySecondFactorBodySchema = z.object({
	response: z.any(),
	trustDevice: z
		.boolean()
		.meta({
			description:
				"If true, the device will be trusted and not asked for a second factor for a while. Eg: true",
		})
		.optional(),
	requireSession: requireSessionField,
});

/**
 * ### Endpoint
 *
 * POST `/two-factor/verify-passkey`
 *
 * ### API Methods
 *
 * **server:**
 * `auth.api.verifyPasskeySecondFactor`
 *
 * **client:**
 * `authClient.passkey.verifySecondFactor`
 */
export const verifyPasskeySecondFactor = (opts: RequiredPassKeyOptions) =>
	createAuthEndpoint(
		"/two-factor/verify-passkey",
		{
			method: "POST",
			body: verifyPasskeySecondFactorBodySchema,
			metadata: {
				openapi: {
					operationId: "passkeyVerifySecondFactor",
					description:
						"Answer a pending two-factor challenge with a passkey of the account",
				},
			},
		},
		async (ctx) => {
			assertSecondFactorOffered(ctx, opts);
			const {
				session,
				valid,
				proven,
				beginAttempt,
				consumeChallenge,
				finishing,
			} = await verifyTwoFactor(ctx, ctx.body);
			const userId = session.user.id;
			const activeSession = session.session;
			const isSignIn = !activeSession;
			const answer = async (
				signedIn?:
					| { session: Session; held: () => void; claim: TwoFactorClaim }
					| undefined,
			) => {
				// The lockout lives on the authenticator app's row, when there is one.
				const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
					model: twoFactorTable,
					where: [{ field: "userId", value: userId }],
				});
				if (isSignIn && twoFactor) {
					await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
				}
				const attempt = isSignIn
					? await beginAttempt(DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS)
					: null;
				let checked: Awaited<ReturnType<typeof checkAssertion>>;
				try {
					checked = await checkAssertion(ctx, opts, userId, ctx.body.response);
					// A passkey whose removal the claim announces does not count
					// as one of the account's: not as its proof either.
					if (
						checked &&
						signedIn?.claim.removing != null &&
						String(checked.passkey.id) === signedIn.claim.removing
					) {
						checked = null;
					}
					if (checked && opts.authentication?.afterVerification) {
						await opts.authentication.afterVerification({
							ctx,
							verification: checked.verification,
							clientData: ctx.body.response,
						});
					}
				} catch (error) {
					// A server error before the key is checked must not spend the slot.
					await attempt?.restore();
					throw error;
				}
				if (!checked) {
					await attempt?.recordFailure();
					if (isSignIn && twoFactor) {
						await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
					}
					throw APIError.from(
						"UNAUTHORIZED",
						PASSKEY_ERROR_CODES.AUTHENTICATION_FAILED,
					);
				}
				const { passkey, verification } = checked;
				return finishing(attempt, async () => {
					// First, so that nothing is written for a sign-in that is refused
					// after all. Signed in, there is none to take.
					await consumeChallenge(ctx);
					await ctx.context.adapter.update<Passkey>({
						model: "passkey",
						where: [{ field: "id", value: passkey.id }],
						update: {
							counter: verification.authenticationInfo.newCounter,
						},
					});
					if (isSignIn && twoFactor) {
						await resetTwoFactorFailures(ctx, twoFactorTable, twoFactor);
					}
					if (signedIn) {
						// Signed in, this call has one purpose: finishing a setup. Answering
						// success with nothing finished would leave the person believing
						// two-factor is on, or that the codes they were shown are stored.
						const finished = await finishPasskeySetup(
							ctx,
							signedIn.session,
							twoFactor,
							signedIn.held,
							signedIn.claim,
						);
						if (!finished) {
							throw APIError.from(
								"BAD_REQUEST",
								PASSKEY_ERROR_CODES.SETUP_NOT_STARTED,
							);
						}
						if (finished !== "finished") return ctx.json(finished);
					}
					// At sign in, burns the pending challenge and opens the session.
					// Signed in, with nothing left to finish, the passkey is proof the
					// person is there now: the session is renewed, as a right code from
					// an authenticator app renews it.
					return signedIn ? proven(ctx) : valid(ctx);
				});
			};
			if (!activeSession) return answer();
			// Signed in, this is a change to the account's two-factor: made
			// under its claim, which is taken before the WebAuthn challenge is
			// spent, so a call that has to try again can send the same answer.
			return withTwoFactorClaim(ctx, userId, (held, claim) =>
				answer({ session: activeSession, held, claim }),
			);
		},
	);
