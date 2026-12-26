import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError } from "@entro-auth/core/error";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { isRecord } from "@entro-auth/core/utils/is-record";
import * as z from "zod";
import { getAuthoritativeSessionFromCtx } from "../../api";
import { expireCookie, getSignedCookie, setSessionCookie } from "../../cookies";
import { generateRandomString } from "../../crypto/random";
import { parseUserOutput } from "../../db/schema";
import { isAPIError } from "../../utils/is-api-error";
import {
	isPasswordCurrent,
	isSessionToKeep,
	parsePasswordBound,
} from "../../utils/password-bound";
import type { TwoFactorClaim } from "./claim";
import {
	BACKUP_CODES_ONLY,
	DEFAULT_ACCOUNT_LOCKOUT_DURATION_SECONDS,
	DEFAULT_ACCOUNT_LOCKOUT_MAX_FAILED_ATTEMPTS,
	TRUST_DEVICE_COOKIE_MAX_AGE,
	TRUST_DEVICE_COOKIE_NAME,
	TWO_FACTOR_COOKIE_NAME,
} from "./constant";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";
import { hasPasskey, passkeySecondFactorEnabled } from "./passkey";
import type {
	TwoFactorOptions,
	TwoFactorTable,
	UserWithTwoFactor,
} from "./types";

/** Body field of the endpoints that check a code. */
export const requireSessionField = z
	.boolean()
	.meta({
		description:
			"If true, only the signed-in account is checked, and a pending sign-in in the request is ignored. For server code that asks the signed-in person to prove it is them",
	})
	.optional();

/**
 * Whose second step a request takes: that of the pending sign-in its
 * challenge cookie names, or else of the session it came with.
 *
 * @param requireSession Asks for the session's, and refuses a request without
 * one. A challenge is ignored: it is to an account of the sender's choice.
 */
export async function verifyTwoFactor(
	ctx: GenericEndpointContext,
	{ requireSession = false }: { requireSession?: boolean | undefined } = {},
) {
	const invalid = (errorKey: keyof typeof TWO_FACTOR_ERROR_CODES) => {
		throw APIError.from("UNAUTHORIZED", TWO_FACTOR_ERROR_CODES[errorKey]);
	};

	const twoFactorCookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME);
	const signedTwoFactorCookie = requireSession
		? null
		: await getSignedCookie(ctx, twoFactorCookie.name);
	// The challenge cannot be used any more. Its cookie would be in the way of
	// a check of the session.
	const over = () => {
		expireCookie(ctx, twoFactorCookie);
		return APIError.from(
			"UNAUTHORIZED",
			TWO_FACTOR_ERROR_CODES.INVALID_TWO_FACTOR_COOKIE,
		);
	};
	// A challenge says who is signing in. A session that comes with it, by
	// cookie or by bearer token, may be somebody else's: it is not even read.
	const session = signedTwoFactorCookie
		? null
		: await getAuthoritativeSessionFromCtx(ctx);
	if (!session) {
		if (requireSession) {
			throw APIError.from("UNAUTHORIZED", {
				message: "Unauthorized",
				code: "UNAUTHORIZED",
			});
		}
		if (!signedTwoFactorCookie) {
			throw APIError.from(
				"UNAUTHORIZED",
				TWO_FACTOR_ERROR_CODES.INVALID_TWO_FACTOR_COOKIE,
			);
		}
		const verificationToken =
			await ctx.context.internalAdapter.findVerificationValue(
				signedTwoFactorCookie,
			);
		if (
			!verificationToken ||
			!(new Date(verificationToken.expiresAt).getTime() > Date.now())
		) {
			throw over();
		}
		const challenge = parsePasswordBound(verificationToken);
		const user = (await ctx.context.internalAdapter.findUserById(
			challenge.userId,
		)) as UserWithTwoFactor | null;
		if (
			!user?.twoFactorEnabled ||
			!(await isPasswordCurrent(ctx.context, challenge))
		) {
			throw over();
		}
		const dontRememberMe = await getSignedCookie(
			ctx,
			ctx.context.authCookies.dontRememberToken.name,
		);
		let consumedChallenge: Awaited<
			ReturnType<typeof ctx.context.internalAdapter.consumeVerificationValue>
		> = null;
		const consumeChallenge = async (ctx: GenericEndpointContext) => {
			// A second step that has to change something before the session is
			// made (a backup code is spent) takes the challenge first; `valid`
			// then finds it taken by this same request.
			if (consumedChallenge) {
				return consumedChallenge;
			}
			// The 2FA challenge is single-use and time-bounded. Burn it
			// atomically before completing verification so a stale (expired)
			// replay or two concurrent verifications of the same cookie cannot
			// each succeed: the consume returns null for an expired or
			// already-consumed row, and only the first racer wins it.
			const consumed =
				await ctx.context.internalAdapter.consumeVerificationValue(
					signedTwoFactorCookie,
				);
			if (consumed?.value !== verificationToken.value) throw over();
			// From here on, so that it is given back if the next read fails.
			consumedChallenge = consumed;
			// The password may have changed while the code was being checked.
			if (!(await isPasswordCurrent(ctx.context, challenge))) {
				consumedChallenge = null;
				throw over();
			}
			return consumed;
		};
		/**
		 * Puts back a challenge this request took, after a failure that was the
		 * server's and not the person's (a conflicting write, a failing custom
		 * `encrypt`): the same sign-in can then be tried again.
		 */
		const restoreChallenge = async () => {
			if (!consumedChallenge) return;
			await ctx.context.internalAdapter.createVerificationValue({
				identifier: signedTwoFactorCookie,
				value: consumedChallenge.value,
				expiresAt: consumedChallenge.expiresAt,
				// When it was issued: one that records no password is compared
				// by that.
				createdAt: consumedChallenge.createdAt,
			});
			consumedChallenge = null;
		};
		/** Set once the sign-in was refused, or has its session. */
		let settled = false;
		/**
		 * Finishes a sign-in whose answer was right. When the server fails on
		 * the way (a write that did not go through), the challenge and the
		 * attempt go back, so the person can answer again. A refusal gives
		 * nothing back, and neither does a failure once the session is there.
		 */
		const finishing = async <T>(
			attempt: { restore: () => Promise<void> } | null,
			finish: () => Promise<T>,
		): Promise<T> => {
			try {
				return await finish();
			} catch (error) {
				if (!settled && (!isAPIError(error) || error.statusCode >= 500)) {
					await attempt?.restore();
					await restoreChallenge();
				}
				throw error;
			}
		};
		const valid = async (ctx: GenericEndpointContext) => {
			await consumeChallenge(ctx);
			// Its token is chosen here, to find it by if it is written and the
			// call fails all the same: a `session.create.after` hook that throws,
			// or the cached copy that could not be stored.
			const token = generateRandomString(32);
			const session = await ctx.context.internalAdapter
				.createSession(user.id, !!dontRememberMe, { token }, true)
				.catch(async (error: unknown) => {
					// Nobody was given the token, so one that cannot be deleted
					// either is of no use to anybody. It ends in its time.
					await ctx.context.internalAdapter
						.deleteSession(token)
						.catch((cause: unknown) =>
							ctx.context.logger.error(
								"Failed to delete the session of a sign-in that failed",
								cause,
							),
						);
					throw error;
				});
			// Not given back from here on.
			const settle = () => {
				settled = true;
				consumedChallenge = null;
			};
			if (!session) {
				// A `session.create.before` hook refused one.
				settle();
				expireCookie(ctx, twoFactorCookie);
				throw APIError.from("INTERNAL_SERVER_ERROR", {
					message: "failed to create session",
					code: "FAILED_TO_CREATE_SESSION",
				});
			}
			// A new password revokes the sessions it finds. This one may have
			// come too late to be found.
			//
			// A session was created, so its `create` hooks ran. Its `delete` hooks
			// run as well, except where sessions are in secondary storage alone:
			// ending one there runs none, whoever ends it. The code that was
			// given stays spent: it was right, and is not to be used twice.
			//
			// When the password cannot be read, that is the server's fault like any
			// other: the session is deleted, and the challenge given back.
			const keep = await isSessionToKeep(ctx, session.token, () =>
				isPasswordCurrent(ctx.context, challenge),
			);
			settle();
			if (!keep) throw over();
			await setSessionCookie(ctx, {
				session,
				user,
			});
			// Always clear the two factor cookie after successful verification
			expireCookie(ctx, twoFactorCookie);
			if (isRecord(ctx.body) && ctx.body.trustDevice) {
				const plugin = ctx.context.getPlugin("two-factor");
				const trustDeviceMaxAge = plugin!.options?.trustDeviceMaxAge;
				const maxAge = trustDeviceMaxAge ?? TRUST_DEVICE_COOKIE_MAX_AGE;
				const trustDeviceCookie = ctx.context.createAuthCookie(
					TRUST_DEVICE_COOKIE_NAME,
					{
						maxAge,
					},
				);
				/**
				 * Create a random identifier for the trust device record.
				 * Store it in the verification table with an expiration
				 * so the server can validate and revoke it.
				 */
				const trustIdentifier = `trust-device-${generateRandomString(32)}`;
				const token = await createHMAC("SHA-256", "base64urlnopad").sign(
					ctx.context.secret,
					`${user.id}!${trustIdentifier}`,
				);
				const trustRecord =
					await ctx.context.internalAdapter.createVerificationValue({
						value: user.id,
						identifier: trustIdentifier,
						expiresAt: new Date(Date.now() + maxAge * 1000),
					});
				// A vetoed record leaves the device untrusted.
				if (trustRecord) {
					await ctx.setSignedCookie(
						trustDeviceCookie.name,
						`${token}!${trustIdentifier}`,
						ctx.context.secret,
						trustDeviceCookie.attributes,
					);
					// delete the dont remember me cookie
					expireCookie(ctx, ctx.context.authCookies.dontRememberToken);
				}
			}
			return ctx.json({
				token: session.token,
				user: parseUserOutput(ctx.context.options, user),
			});
		};
		return {
			valid,
			// The second step of a sign in ends in its new session either way.
			proven: valid,
			/**
			 * Takes the sign-in challenge now, before the caller spends something
			 * that cannot be given back. A challenge that has run out or been
			 * revoked is refused here, with nothing spent.
			 */
			consumeChallenge,
			restoreChallenge,
			finishing,
			/**
			 * Ends the sign-in challenge without a session, for a second step
			 * that asked for none (`disableSession`): the challenge cannot be
			 * used again and its cookie is cleared.
			 */
			completeChallenge: async (ctx: GenericEndpointContext) => {
				await consumeChallenge(ctx);
				expireCookie(ctx, twoFactorCookie);
			},
			invalid,
			session: {
				session: null,
				user,
			},
			key: signedTwoFactorCookie,
			beginAttempt: async (allowedAttempts: number) => {
				const identifier = `2fa-attempts-${signedTwoFactorCookie}`;
				// Consume the precreated counter as the atomic race gate; a missing
				// row means a lost race or an expired challenge. The cookie stays:
				// in a race, the other request puts the counter back.
				const consumed = await ctx.context.internalAdapter
					.consumeVerificationValue(identifier)
					.catch(() => null);
				if (!consumed) {
					throw APIError.from(
						"UNAUTHORIZED",
						TWO_FACTOR_ERROR_CODES.INVALID_TWO_FACTOR_COOKIE,
					);
				}
				const parsed = Number(consumed.value);
				// A corrupt counter fails closed (treated as spent).
				const attempts =
					Number.isInteger(parsed) && parsed >= 0 ? parsed : allowedAttempts;
				if (attempts >= allowedAttempts) {
					// Budget spent: cancel the whole challenge so every factor must
					// start a new sign-in, and clear the now-dead cookie.
					try {
						await ctx.context.internalAdapter.consumeVerificationValue(
							signedTwoFactorCookie,
						);
					} catch {
						expireCookie(ctx, twoFactorCookie);
						throw APIError.from(
							"INTERNAL_SERVER_ERROR",
							TWO_FACTOR_ERROR_CODES.FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE,
						);
					}
					expireCookie(ctx, twoFactorCookie);
					throw APIError.from(
						"BAD_REQUEST",
						TWO_FACTOR_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE,
					);
				}
				// Without the counter nothing more can be tried, so a challenge
				// whose counter could not be put back is over.
				const rearm = async (count: number) => {
					const armed = await ctx.context.internalAdapter
						.createVerificationValue({
							value: `${count}`,
							identifier,
							expiresAt: verificationToken.expiresAt,
						})
						.catch(() => null);
					if (!armed) expireCookie(ctx, twoFactorCookie);
				};
				return {
					// recordFailure spends a slot; restore returns it on a server
					// error. Both swallow write errors (fail closed).
					recordFailure: () => rearm(attempts + 1),
					restore: () => rearm(attempts),
				};
			},
		};
	}
	return {
		// A signed-in session has no challenge to take.
		consumeChallenge: async (_ctx: GenericEndpointContext) => null,
		restoreChallenge: async () => {},
		finishing: <T>(_attempt: unknown, finish: () => Promise<T>) => finish(),
		valid: async (ctx: GenericEndpointContext) => {
			return ctx.json({
				token: session.session.token,
				user: parseUserOutput(ctx.context.options, session.user),
			});
		},
		/**
		 * A right code from someone signed in to an account with two-factor on
		 * is proof they are there now. The session is renewed: a new token and
		 * a new start, so it is fresh, which is the step-up such an account
		 * would otherwise have to sign in again for. It stays the same session,
		 * so what was issued in it (an OAuth grant, for one) stays valid.
		 */
		proven: async (ctx: GenericEndpointContext) => {
			const answer = (token: string) =>
				ctx.json({
					token,
					user: parseUserOutput(ctx.context.options, session.user),
				});
			// Nothing is renewed when another request replaced this session
			// since it was read (two right codes sent at once, or a setup
			// finished meanwhile), or when an update hook of the application
			// refused. The code was right either way; the session is as it was.
			const renewed = await ctx.context.internalAdapter.renewSession(
				session.session.token,
			);
			if (!renewed) {
				return answer(session.session.token);
			}
			await setSessionCookie(ctx, { session: renewed, user: session.user });
			return answer(renewed.token);
		},
		// A signed-in session has no challenge to end.
		completeChallenge: async (_ctx: GenericEndpointContext) => {},
		invalid,
		session,
		key: `${session.user.id}!${session.session.id}`,
		// A check for a signed-in session has no challenge to cap; the account's
		// lockout counts its wrong codes.
		beginAttempt: async (_allowedAttempts: number) => ({
			recordFailure: async () => {},
			restore: async () => {},
		}),
	};
}

function resolveAccountLockoutConfig(ctx: GenericEndpointContext) {
	const options = ctx.context.getPlugin("two-factor")?.options as
		| TwoFactorOptions
		| undefined;
	const lockout = options?.accountLockout;
	return {
		enabled: lockout?.enabled ?? true,
		maxFailedAttempts:
			lockout?.maxFailedAttempts ?? DEFAULT_ACCOUNT_LOCKOUT_MAX_FAILED_ATTEMPTS,
		durationMs:
			(lockout?.durationSeconds ?? DEFAULT_ACCOUNT_LOCKOUT_DURATION_SECONDS) *
			1000,
	};
}

/**
 * Reject the verification when the account is locked, and lazily clear an
 * expired lock. The lock caps consecutive failed verifications per account,
 * across challenges and factors (NIST SP 800-63B §5.2.2).
 */
export async function assertTwoFactorNotLocked(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	twoFactor: TwoFactorTable,
): Promise<void> {
	const { enabled } = resolveAccountLockoutConfig(ctx);
	if (!enabled || !twoFactor.lockedUntil) return;
	const lockedUntil = new Date(twoFactor.lockedUntil);
	if (lockedUntil.getTime() > Date.now()) {
		throw APIError.from(
			"TOO_MANY_REQUESTS",
			TWO_FACTOR_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED,
		);
	}
	// Clear the expired lock, guarded on it still being expired, so a lock set
	// by a concurrent request after this read is not wiped.
	await ctx.context.adapter.incrementOne({
		model: twoFactorTable,
		where: [
			{ field: "id", value: twoFactor.id },
			{ field: "lockedUntil", operator: "lte", value: new Date() },
		],
		increment: {},
		set: { failedVerificationCount: 0, lockedUntil: null },
	});
}

/**
 * Count one failed verification toward the account-level budget, and lock the
 * account once the budget is spent. The increment is atomic, so concurrent
 * failures cannot lose updates. It is unguarded so it still applies to a row
 * whose counter is null or absent (a row created before the migration, or a
 * document-store record predating the column), where a guarded comparison
 * would never match.
 */
export async function recordTwoFactorFailure(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	twoFactor: TwoFactorTable,
): Promise<void> {
	const { enabled, maxFailedAttempts, durationMs } =
		resolveAccountLockoutConfig(ctx);
	if (!enabled) return;
	const updated = await ctx.context.adapter.incrementOne<TwoFactorTable>({
		model: twoFactorTable,
		where: [{ field: "id", value: twoFactor.id }],
		increment: { failedVerificationCount: 1 },
	});
	if ((updated?.failedVerificationCount ?? 0) >= maxFailedAttempts) {
		await ctx.context.adapter.incrementOne({
			model: twoFactorTable,
			where: [
				{ field: "id", value: twoFactor.id },
				{
					field: "failedVerificationCount",
					operator: "gte",
					value: maxFailedAttempts,
				},
			],
			increment: {},
			set: { lockedUntil: new Date(Date.now() + durationMs) },
		});
	}
}

/**
 * Clear the account-level failure budget after a successful verification, so the
 * count tracks only consecutive failures. The write is unconditional: a snapshot
 * read at the start of the request can miss a concurrent failure, so skipping it
 * could leave the counter non-zero after a success.
 */
export async function resetTwoFactorFailures(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	twoFactor: TwoFactorTable,
): Promise<void> {
	const { enabled } = resolveAccountLockoutConfig(ctx);
	if (!enabled) return;
	await ctx.context.adapter.update({
		model: twoFactorTable,
		where: [{ field: "id", value: twoFactor.id }],
		update: { failedVerificationCount: 0, lockedUntil: null },
	});
}

/**
 * Drop an authenticator app setup that was started and never finished.
 *
 * Call it when two-factor is being turned on by another method. Starting a
 * setup issues backup codes at once, and they work as soon as the account has
 * two-factor on. A setup left unfinished while two-factor was off would then
 * hand whoever started it a second step the account's owner cannot see.
 *
 * While two-factor is off no row is in use, whatever it says of itself: rows
 * from before the `verified` column read as verified. Whether it is off is
 * read from the database, since a session can lag behind it.
 *
 * @param held - The check of the account's claim this runs under, called
 * after the look and before the delete.
 */
export async function discardUnfinishedEnrollment(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	userId: string,
	held?: () => void,
): Promise<void> {
	if (await twoFactorIsOn(ctx, userId)) return;
	// Every row: a lost race or an older version may have left more than one.
	const rows = await ctx.context.adapter.findMany<TwoFactorTable>({
		model: twoFactorTable,
		where: [{ field: "userId", value: userId }],
	});
	held?.();
	for (const row of rows) await deleteRowAsSeen(ctx, twoFactorTable, row);
}

/**
 * Deletes a two-factor row if it is still what was seen under the claim. A
 * delete that lands late must not take a setup that was finished, or started
 * over, since: finishing changes `verified`, starting over the secret or the
 * backup codes.
 */
async function deleteRowAsSeen(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	row: TwoFactorTable,
) {
	await ctx.context.adapter.consumeOne({
		model: twoFactorTable,
		where: [
			{ field: "id", value: row.id },
			{ field: "secret", value: row.secret },
			{ field: "backupCodes", value: row.backupCodes },
			{ field: "verified", value: row.verified ?? null },
		],
	});
}

/**
 * Turns two-factor off for an account and deletes its row, so that none is
 * left behind for a later setup to trip over.
 *
 * @param held - The early stop of the account's claim this runs under.
 * @param claim - That claim: whether two-factor is on is written through it.
 * @param data - What else to write to the account in the same update.
 */
export async function turnTwoFactorOff(
	ctx: GenericEndpointContext,
	twoFactorTable: string,
	userId: string,
	held: () => void,
	claim: TwoFactorClaim,
	data: Record<string, unknown> = {},
) {
	// Every row: a database from before `userId` was unique may hold more.
	const rows = await ctx.context.adapter.findMany<TwoFactorTable>({
		model: twoFactorTable,
		where: [{ field: "userId", value: userId }],
	});
	const updated = await claim.updateUser({ ...data, twoFactorEnabled: false });
	for (const row of rows) {
		held();
		await deleteRowAsSeen(ctx, twoFactorTable, row);
	}
	return updated;
}

/**
 * The second steps an account can take after its password: the ones a sign in
 * is answered with.
 *
 * @param row - The account's two-factor row, or none.
 * @param removing - A passkey whose removal the account's claim announces,
 * which does not count.
 */
export async function secondSteps(
	ctx: GenericEndpointContext,
	userId: string,
	row: TwoFactorTable | null,
	removing?: string | null,
) {
	const options: TwoFactorOptions | undefined =
		ctx.context.getPlugin("two-factor")?.options;
	const steps: ("totp" | "otp" | "passkey")[] = [];
	// An app is set up per account: only one with a proved secret counts.
	if (
		!options?.totpOptions?.disable &&
		row &&
		row.verified !== false &&
		row.secret !== BACKUP_CODES_ONLY
	) {
		steps.push("totp");
	}
	// Sent codes are the server's: any account with two-factor on gets them.
	if (options?.otpOptions?.sendOTP) steps.push("otp");
	// A passkey is per account too, where the passkey plugin offers it.
	if (
		passkeySecondFactorEnabled(ctx) &&
		(await hasPasskey(ctx, userId, removing))
	) {
		steps.push("passkey");
	}
	return steps;
}

/**
 * Whether two-factor is on for an account, read from the database.
 *
 * A request's session can lag behind it: with a secondary storage the session
 * carries a stored copy of the user. Everything that turns two-factor on, or
 * decides what a row means, asks here. While this answers no, a row is a setup
 * that was not finished, whatever the row says of itself.
 */
export async function twoFactorIsOn(
	ctx: GenericEndpointContext,
	userId: string,
): Promise<boolean> {
	const user = (await ctx.context.internalAdapter.findUserById(
		userId,
	)) as UserWithTwoFactor | null;
	return !!user?.twoFactorEnabled;
}
