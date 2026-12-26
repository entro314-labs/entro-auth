import type { GenericEndpointContext } from "@entro-auth/core";
import {
	queueAfterTransactionHook,
	runWithTransaction,
} from "@entro-auth/core/context";
import type { Account, User } from "@entro-auth/core/db";
import {
	APIError,
	BASE_ERROR_CODES,
	EntroAuthError,
} from "@entro-auth/core/error";
import { isRecord } from "@entro-auth/core/utils/is-record";
import {
	credentialAccountsOf,
	keepsCredentialAccount,
} from "./credential-account";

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

/** Logs a failure that is dealt with anyway: the logger can fail as well. */
export function logFailure(
	ctx: GenericEndpointContext,
	message: string,
	error: unknown,
): void {
	try {
		ctx.context.logger.error(message, error);
	} catch {
		// Whoever calls goes on with the failure itself.
	}
}

/** What to throw for several failures at once, or for the only one. */
export function causeOf(errors: unknown[]): unknown {
	return errors.length > 1
		? new AggregateError(
				errors,
				"More than one step failed after the password was saved",
			)
		: errors[0];
}

/**
 * Writes a new password and then ends the user's sessions, in one transaction,
 * and ends them again once it is committed. Until then a sign-in with the old
 * password still succeeds, and its session is not among those the first
 * revocation found.
 *
 * The write comes first, so that a request that is refused by it, or whose
 * write a hook vetoes, ends no session. Sessions in secondary storage are
 * removed by an after-commit hook, so they can't roll back with the write.
 *
 * A failure of the write, of the first revocation or of the commit is thrown,
 * and nothing is changed. On an adapter without transactions the password
 * stays changed when the first revocation fails: that is returned then, like
 * everything that fails after the commit.
 *
 * The write is of the credential account that counts. A user can have others,
 * from requests that made one at the same time: they get the same password. One
 * that is made while this runs does not: whoever makes it settles that.
 *
 * @param write Returns the account as written, or `null` when a hook vetoed it.
 * @returns `written` is what `write` returned. `unrevoked` holds the failures
 * of the revocations: sessions made with the old password may still be live.
 * `failures` holds those of other hooks.
 */
export async function replacePassword(
	ctx: GenericEndpointContext,
	userId: string,
	{
		passwordHash,
		write,
		revoke,
	}: {
		passwordHash: string;
		write: () => Promise<Account | null>;
		revoke: boolean;
	},
): Promise<{
	written: { id: string; hash: string } | null;
	unrevoked: unknown[];
	failures: unknown[];
}> {
	const { adapter, internalAdapter } = ctx.context;
	const unrevoked: unknown[] = [];
	const revocationFailed = (error: unknown) => {
		unrevoked.push(error);
		logFailure(
			ctx,
			"Failed to revoke the sessions made with a password that was replaced",
			error,
		);
	};
	const state: {
		saved?: { id: string; hash: string } | undefined;
		revoking?: { error: unknown } | undefined;
		/** The work was committed, or cannot be taken back. */
		kept: boolean;
	} = { kept: false };
	try {
		await runWithTransaction(adapter, async () => {
			state.saved = undefined;
			state.revoking = undefined;
			// Queued ahead of the hooks of the write and of the sessions, so a
			// session that those create stays. With onError, so that it runs
			// whatever they do, and they whatever it does. It runs only for work
			// that was not rolled back.
			await queueAfterTransactionHook(
				async () => {
					state.kept = true;
					if (revoke && state.saved) {
						await internalAdapter.deleteUserSessions(userId);
					}
				},
				{ onError: revocationFailed },
			);
			const accounts = credentialAccountsOf(
				await internalAdapter.findAccounts(userId),
				userId,
			);
			const written = await write();
			if (written === null) return;
			// A hook can have written another hash in its place.
			const hash = written?.password ?? passwordHash;
			state.saved = { id: written?.id, hash };
			for (const other of accounts) {
				if (other.id !== written?.id && other.password !== hash) {
					await internalAdapter.updateAccount(other.id, {
						password: passwordHash,
					});
				}
			}
			if (!revoke) return;
			try {
				await internalAdapter.deleteUserSessions(userId);
			} catch (error) {
				state.revoking = { error };
				throw error;
			}
		});
	} catch (error) {
		if (!state.kept || !state.saved) throw error;
		const written = state.saved;
		if (state.revoking?.error !== error) {
			return { written, unrevoked, failures: [error] };
		}
		revocationFailed(error);
		return { written, unrevoked, failures: [] };
	}
	return { written: state.saved ?? null, unrevoked, failures: [] };
}

/**
 * Sets a user's credential password after a reset, revoking their sessions
 * when `emailAndPassword.revokeSessionsOnPasswordReset` is enabled.
 *
 * `consume` spends the single-use reset token or OTP and throws when it is no
 * longer valid. It runs first inside the same transaction as the password
 * write and the revocation, so a failure in any of them leaves all three
 * unchanged and the user can retry. Verification values held only in
 * secondary storage are consumed with `getAndDelete`, which can't roll back,
 * so a later failure there still spends the token.
 *
 * It returns the account as it was when the reset was asked for. The write
 * replaces that password and no other, so one that was saved in the meantime
 * stays, and the reset is refused with `missed`. So is one that made the
 * user's first credential account while another request did the same, if the
 * other's is the one that counts. The sessions are ended by then.
 *
 * Each plugin's `onPasswordReset` then runs, after the commit, so a plugin
 * that revokes its own credentials sees the new password and the revoked
 * sessions. It runs even when the user had no live session. A plugin that
 * throws does not stop the others, so one plugin's failure can't skip another's
 * revocation. The first error is rethrown after every plugin has run.
 * The application's `onPasswordReset` follows, and then `andThen`.
 *
 * All of them also run after a revocation that failed: the password is
 * replaced by then. That failure is what is thrown at the end, whatever else
 * failed after it.
 *
 * @param andThen What else the caller does for a reset that went through.
 */
export async function resetCredentialPassword(
	ctx: GenericEndpointContext,
	user: User,
	passwordHash: string,
	{
		consume,
		missed,
		andThen,
	}: {
		consume: () => Promise<Account | null>;
		missed: () => unknown;
		andThen?: () => Promise<unknown>;
	},
) {
	const userId = user.id;
	const { options, internalAdapter } = ctx.context;
	let created = false;
	const { written, unrevoked, failures } = await replacePassword(ctx, userId, {
		passwordHash,
		revoke: options.emailAndPassword?.revokeSessionsOnPasswordReset !== false,
		write: async () => {
			const replaced = await consume();
			const current = await internalAdapter.findCredentialAccount(userId);
			created = !current;
			if (!current) {
				return internalAdapter.createAccount({
					userId,
					providerId: "credential",
					accountId: userId,
					password: passwordHash,
				});
			}
			return internalAdapter.updateAccount(
				replaced?.id ?? current.id,
				{ password: passwordHash },
				{
					where: [{ field: "password", value: replaced?.password ?? null }],
					missed,
				},
			);
		},
	});
	if (
		created &&
		written &&
		!(await keepsCredentialAccount(ctx, userId, written.id))
	) {
		throw missed();
	}
	// A hook that failed after the commit stops what follows, unless the
	// revocation failed as well: that is told once everybody else was.
	if (failures.length && !unrevoked.length) throw failures[0];
	const later: unknown[] = [];
	for (const plugin of options.plugins ?? []) {
		try {
			await plugin.onPasswordReset?.({ userId }, ctx);
		} catch (error) {
			later.push(error);
		}
	}
	if (!later.length) {
		try {
			await options.emailAndPassword?.onPasswordReset?.({ user }, ctx.request);
			await andThen?.();
		} catch (error) {
			later.push(error);
		}
	}
	if (unrevoked.length) {
		// Ahead of what failed later, which can be an answer of its own and read
		// as a reset that was refused. The log may not have told of it.
		throw new EntroAuthError(
			"The password was reset, but sessions made with the old one may still be live",
			{ cause: causeOf([...unrevoked, ...failures, ...later]) },
		);
	}
	if (later.length) throw later[0];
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
