import type { GenericEndpointContext } from "@entro-auth/core";
import {
	getCurrentAdapter,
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
 * write a hook vetoes, ends no session. From the moment it may have landed the
 * password counts as saved: the sessions are ended and whoever calls finishes
 * its work, and only then is told what failed. A failure is thrown from here
 * only if nothing was changed: the write was refused or did not land, or its
 * transaction was rolled back.
 *
 * Without transactions a write can fail in a way that leaves open whether it
 * landed, with a row that cannot be read either. The row is looked at once
 * more, and if that fails as well, the write is taken to have landed.
 *
 * @param write Writes the credential account that was checked, and returns it,
 * or `null` when a hook vetoed it. It calls `uncertain` with the hash when it
 * fails without telling whether that was written. A user can have other
 * credential accounts, from requests that made one at the same time: they get
 * the same password, as part of the same change.
 * @param oneByOne Ends the sessions that are left one at a time the second
 * time. A `session.delete.before` hook that keeps one keeps them all otherwise.
 * @returns `written` is `null` after a veto. `unrevoked` holds the failures of
 * the revocations: sessions made with the old password may still be live.
 * `failures` holds the others.
 */
export async function replacePassword(
	ctx: GenericEndpointContext,
	userId: string,
	{
		passwordHash,
		write,
		revoke,
		oneByOne = false,
	}: {
		passwordHash: string;
		write: (uncertain: (hash: string) => void) => Promise<Account | null>;
		revoke: boolean;
		oneByOne?: boolean;
	},
): Promise<{
	written: { hash: string } | null;
	unrevoked: unknown[];
	failures: unknown[];
}> {
	const { adapter, internalAdapter } = ctx.context;
	const unrevoked: unknown[] = [];
	const failures: unknown[] = [];
	const revocationFailed = (error: unknown) => {
		unrevoked.push(error);
		logFailure(
			ctx,
			"Failed to revoke the sessions made with a password that was replaced",
			error,
		);
	};
	const credentialAccounts = async () =>
		(await internalAdapter.findAccounts(userId)).filter(
			({ providerId, accountId }) =>
				providerId === "credential" && accountId === userId,
		);
	const begin = () => ({
		/** The credential accounts there were before the write. */
		accounts: [] as Account[],
		saved: undefined as { id: string | undefined; hash: string } | undefined,
		/** The hash of a write that may have landed. */
		uncertain: undefined as string | undefined,
		followed: false,
		revoked: false,
		revoking: undefined as { error: unknown } | undefined,
		/** The work was committed, or cannot be taken back. */
		kept: false,
	});
	let state = begin();

	/** Gives the user's other credential accounts the password too. */
	const follow = async ({
		id,
		hash,
	}: {
		id?: string | undefined;
		hash: string;
	}) => {
		state.followed = true;
		const others = state.accounts.filter(
			(account) => account.id !== id && account.password !== hash,
		);
		if (!others.length) return;
		// Not a change of its own: hooks were asked, and are told, about the one.
		await (
			await getCurrentAdapter(adapter)
		).updateMany({
			model: "account",
			where: [
				{
					field: "id",
					operator: "in",
					value: others.map((account) => account.id),
				},
			],
			update: { password: hash },
		});
	};
	const lookAgain = async (hash: string) => {
		try {
			const row = (await credentialAccounts()).find(
				(account) => account.password === hash,
			);
			if (row) state.saved = { id: row.id, hash };
			state.uncertain = undefined;
		} catch {
			// Still not known. The failure of the write is told in any case.
		}
	};
	const revokeAgain = async () => {
		if (!oneByOne || !state.revoked) {
			await internalAdapter.deleteUserSessions(userId);
		}
		if (!oneByOne) return;
		for (const { token } of await internalAdapter.listSessions(userId)) {
			await internalAdapter.deleteSession(token);
		}
	};

	try {
		await runWithTransaction(adapter, async () => {
			state = begin();
			// Queued ahead of the hooks of the write and of the sessions, so a
			// session that those create stays. With onError, so that it runs
			// whatever they do, and they whatever it does. It runs only for work
			// that was not rolled back.
			await queueAfterTransactionHook(
				async () => {
					state.kept = true;
					if (state.uncertain !== undefined) await lookAgain(state.uncertain);
					if (revoke && (state.saved || state.uncertain !== undefined)) {
						await revokeAgain();
					}
				},
				{ onError: revocationFailed },
			);
			state.accounts = await credentialAccounts();
			const written = await write((hash) => {
				state.uncertain = hash;
			});
			if (written === null) return;
			// A hook can have written another hash in its place.
			state.saved = {
				id: written?.id,
				hash: written?.password ?? passwordHash,
			};
			await follow(state.saved);
			if (!revoke) return;
			try {
				await internalAdapter.deleteUserSessions(userId);
				state.revoked = true;
			} catch (error) {
				state.revoking = { error };
				throw error;
			}
		});
	} catch (error) {
		if (!state.kept || !(state.saved || state.uncertain !== undefined)) {
			throw error;
		}
		if (state.revoking?.error === error) revocationFailed(error);
		else failures.push(error);
		if (state.saved && !state.followed) {
			await follow(state.saved).catch((error: unknown) => {
				failures.push(error);
			});
		}
	}
	const hash = state.saved?.hash ?? state.uncertain;
	return {
		written: hash === undefined ? null : { hash },
		unrevoked,
		failures,
	};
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
 * stays, and the reset is refused with `missed`.
 *
 * Each plugin's `onPasswordReset` then runs, after the commit, so a plugin
 * that revokes its own credentials sees the new password and the revoked
 * sessions. It runs even when the user had no live session. A plugin that
 * throws does not stop the others, so one plugin's failure can't skip another's
 * revocation. The first error is rethrown after every plugin has run.
 * The application's `onPasswordReset` follows, and then `andThen`.
 *
 * All of them run once the password is saved, or may be, whatever failed since:
 * a revocation, a hook, or the write itself without telling whether it landed.
 * That failure is what is thrown at the end, whatever else failed after it.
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
	const { unrevoked, failures } = await replacePassword(ctx, userId, {
		passwordHash,
		revoke: options.emailAndPassword?.revokeSessionsOnPasswordReset !== false,
		write: async (uncertain) => {
			const replaced = await consume();
			const current = await internalAdapter.findCredentialAccount(userId);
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
					uncertain,
				},
			);
		},
	});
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
	if (unrevoked.length || failures.length) {
		// Ahead of what failed later, and never as it is: an answer of its own
		// would read as a reset that was refused. The log may not have told of it.
		throw new EntroAuthError(
			unrevoked.length
				? "The password was reset, but sessions made with the old one may still be live"
				: "The password was reset, or may have been, but the request could not be finished",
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
