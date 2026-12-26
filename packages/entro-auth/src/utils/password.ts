import type { GenericEndpointContext } from "@entro-auth/core";
import {
	queueAfterTransactionHook,
	runWithTransaction,
} from "@entro-auth/core/context";
import type { User } from "@entro-auth/core/db";
import {
	APIError,
	BASE_ERROR_CODES,
	EntroAuthError,
} from "@entro-auth/core/error";
import { isRecord } from "@entro-auth/core/utils/is-record";

export function assertPasswordNotTooShort(
	ctx: GenericEndpointContext,
	password: string,
) {
	if (password.length < ctx.context.password.config.minPasswordLength) {
		ctx.context.logger.warn("Password is too short");
		throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_SHORT);
	}
}

export function assertPasswordNotTooLong(
	ctx: GenericEndpointContext,
	password: string,
) {
	if (password.length > ctx.context.password.config.maxPasswordLength) {
		ctx.context.logger.warn("Password is too long");
		throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_LONG);
	}
}

/**
 * Revokes sessions a second time, once the new password is committed. Until
 * then a sign-in with the old one still succeeds, and its session is not
 * among those the first revocation found.
 *
 * Call it before that first revocation, and only once the change is known to
 * be allowed: without real transactions it runs even if the change fails. It
 * then comes ahead of the `delete.after` hooks of the sessions that were
 * ended, so a session those hooks create stays.
 *
 * @param failed Told of a failure, which must not be taken for a success. It
 * is thrown once the other hooks have run, unless this keeps it for later.
 */
export async function revokeOnceCommitted(
	revoke: () => Promise<void>,
	failed: (error: unknown) => void = (error) => {
		throw error;
	},
) {
	// Queued with onError so that the other hooks still run.
	await queueAfterTransactionHook(revoke, { onError: failed });
}

/**
 * Sets a user's credential password after a reset, revoking their sessions
 * when `emailAndPassword.revokeSessionsOnPasswordReset` is enabled.
 *
 * `consumeResetToken` spends the single-use reset token or OTP and throws when
 * it is no longer valid. It runs first inside the same transaction as
 * revocation and the password write, so a failure in any of them leaves all
 * three unchanged and the user can retry. Verification values held only in
 * secondary storage are consumed with `getAndDelete`, which can't roll back,
 * so a later failure there still spends the token. Secondary-storage sessions are
 * removed by an after-commit hook, so they can't roll back with the write.
 * Sessions are revoked before the write so that on an adapter without
 * transactions a failure still keeps the old password rather than committing a
 * new one while existing sessions stay valid. They are revoked again after the
 * commit, for a sign-in that got in between with the old password.
 *
 * Each plugin's `onPasswordReset` then runs, after the commit, so a plugin
 * that revokes its own credentials sees the new password and the revoked
 * sessions. It runs even when the user had no live session. A plugin that
 * throws does not stop the others, so one plugin's failure can't skip another's
 * revocation. The first error is rethrown after every plugin has run.
 * The application's `onPasswordReset` follows, and then `andThen`.
 *
 * All of them also run after a second revocation that failed: the password is
 * replaced by then. That failure is what is thrown at the end, whatever else
 * failed after it.
 *
 * @param andThen What else the caller does for a reset that went through.
 */
export async function resetCredentialPassword(
	ctx: GenericEndpointContext,
	user: User,
	passwordHash: string,
	consumeResetToken?: () => Promise<void>,
	andThen?: () => Promise<unknown>,
) {
	const userId = user.id;
	const unrevoked: unknown[] = [];
	const revocationFailed = (error: unknown) => {
		// Before it is logged: the logger can fail too.
		unrevoked.push(error);
		try {
			ctx.context.logger.error(
				"Failed to revoke the sessions made with a password that is being reset",
				error,
			);
		} catch {
			// The failure is thrown at the end, with or without its log line.
		}
	};
	let written = false;
	const replacePassword = async () => {
		written = false;
		await consumeResetToken?.();
		if (
			ctx.context.options.emailAndPassword?.revokeSessionsOnPasswordReset !==
			false
		) {
			await revokeOnceCommitted(
				() => ctx.context.internalAdapter.deleteUserSessions(userId),
				revocationFailed,
			);
			await ctx.context.internalAdapter.deleteUserSessions(userId);
		}
		const account =
			await ctx.context.internalAdapter.findCredentialAccount(userId);
		if (account) {
			await ctx.context.internalAdapter.updatePassword(userId, passwordHash);
		} else {
			await ctx.context.internalAdapter.createAccount({
				userId,
				providerId: "credential",
				accountId: userId,
				password: passwordHash,
			});
		}
		written = true;
	};
	try {
		await runWithTransaction(ctx.context.adapter, replacePassword);
	} catch (error) {
		// With the store of the sessions down, what the first revocation left
		// for after the commit fails like the second did.
		if (!written || !unrevoked.length) throw error;
		revocationFailed(error);
	}
	const failures: unknown[] = [];
	for (const plugin of ctx.context.options.plugins ?? []) {
		try {
			await plugin.onPasswordReset?.({ userId }, ctx);
		} catch (error) {
			failures.push(error);
		}
	}
	if (!failures.length) {
		try {
			await ctx.context.options.emailAndPassword?.onPasswordReset?.(
				{ user },
				ctx.request,
			);
			await andThen?.();
		} catch (error) {
			failures.push(error);
		}
	}
	if (unrevoked.length) {
		// Ahead of what failed later, which can be an answer of its own and read
		// as a reset that was refused. The log may not have told of it.
		const errors = [...unrevoked, ...failures];
		throw new EntroAuthError(
			"The password was reset, but sessions made with the old one may still be live",
			{
				cause:
					errors.length > 1
						? new AggregateError(
								errors,
								"More than one step failed after the password was saved",
							)
						: errors[0],
			},
		);
	}
	if (failures.length) throw failures[0];
}

export async function validatePassword(
	ctx: GenericEndpointContext,
	data: {
		password: string;
		userId: string;
	},
) {
	assertPasswordNotTooLong(ctx, data.password);
	const credentialAccount =
		await ctx.context.internalAdapter.findCredentialAccount(data.userId);
	const currentPassword = credentialAccount?.password;
	if (!credentialAccount || !currentPassword) {
		return false;
	}
	const compare = await ctx.context.password.verify({
		hash: currentPassword,
		password: data.password,
	});
	return compare;
}

export async function checkPassword(userId: string, c: GenericEndpointContext) {
	const value = isRecord(c.body) ? c.body.password : undefined;
	const password = typeof value === "string" ? value : undefined;
	if (password !== undefined) {
		assertPasswordNotTooLong(c, password);
	}
	const credentialAccount =
		await c.context.internalAdapter.findCredentialAccount(userId);
	const currentPassword = credentialAccount?.password;
	if (!credentialAccount || !currentPassword || !password) {
		// Same error as a failed verify to avoid credential / account enumeration.
		if (password) {
			await c.context.password.hash(password);
		}
		throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_PASSWORD);
	}
	const compare = await c.context.password.verify({
		hash: currentPassword,
		password,
	});
	if (!compare) {
		throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_PASSWORD);
	}
	return true;
}

export async function shouldRequirePassword(
	ctx: GenericEndpointContext,
	userId: string,
	allowPasswordless?: boolean,
): Promise<boolean> {
	if (!allowPasswordless) {
		return true;
	}

	const credentialAccount =
		await ctx.context.internalAdapter.findCredentialAccount(userId);

	return Boolean(credentialAccount?.password);
}
