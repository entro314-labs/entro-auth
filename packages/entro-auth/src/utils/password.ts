import type { GenericEndpointContext } from "@entro-auth/core";
import {
	queueAfterTransactionHook,
	runWithTransaction,
} from "@entro-auth/core/context";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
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
 */
export async function revokeOnceCommitted(revoke: () => Promise<void>) {
	await queueAfterTransactionHook(revoke, {
		// Queued with onError so that the other hooks still run, then rethrown:
		// the caller must not take the sessions for ended.
		onError(error) {
			throw error;
		},
	});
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
 */
export async function resetCredentialPassword(
	ctx: GenericEndpointContext,
	userId: string,
	passwordHash: string,
	consumeResetToken?: () => Promise<void>,
) {
	await runWithTransaction(ctx.context.adapter, async () => {
		await consumeResetToken?.();
		if (
			ctx.context.options.emailAndPassword?.revokeSessionsOnPasswordReset !==
			false
		) {
			await revokeOnceCommitted(() =>
				ctx.context.internalAdapter.deleteUserSessions(userId),
			);
			await ctx.context.internalAdapter.deleteUserSessions(userId);
		}
		const account =
			await ctx.context.internalAdapter.findCredentialAccount(userId);
		if (!account) {
			await ctx.context.internalAdapter.createAccount({
				userId,
				providerId: "credential",
				accountId: userId,
				password: passwordHash,
			});
			return;
		}
		await ctx.context.internalAdapter.updatePassword(userId, passwordHash);
	});
	const failures: unknown[] = [];
	for (const plugin of ctx.context.options.plugins ?? []) {
		try {
			await plugin.onPasswordReset?.({ userId }, ctx);
		} catch (error) {
			failures.push(error);
		}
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
