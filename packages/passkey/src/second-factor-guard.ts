import type { GenericEndpointContext } from "@entro-auth/core";
import {
	getCurrentAdapter,
	runWithTransaction,
} from "@entro-auth/core/context";
import { APIError } from "@entro-auth/core/error";
import type {
	TwoFactorOptions,
	TwoFactorTable,
} from "entro-auth/plugins/two-factor";
import {
	BACKUP_CODES_ONLY,
	passkeyBeingRemoved,
	withTwoFactorClaim,
} from "entro-auth/plugins/two-factor";
import type { User } from "entro-auth/types";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { PasskeyOptions } from "./types";

/**
 * Deletes a passkey of the signed-in account, unless that would leave the
 * account with a second step nobody can take.
 *
 * With `secondFactor` on, an account with two-factor enabled is asked for a
 * second step after its password. Without a passkey, an authenticator app or
 * a sent code, there is nothing to answer it with. Backup codes do not count:
 * each works once.
 *
 * The account is read from the database, not from the session, which a cookie
 * cache can leave saying two-factor is off.
 *
 * Two requests could remove an account's last two passkeys at the same
 * moment, each seeing the other's still there, and one could remove the last
 * while a setup that needs it is being finished. The look and the delete are
 * therefore made under the account's claim, as that finish is: one at a time
 * (see `withTwoFactorClaim` in the two-factor plugin). The delete itself is
 * announced in the claim, so that it holds even when it lands late.
 *
 * The claim cannot share a transaction with the delete: it has to be seen by
 * other requests the moment it is taken. What a transaction can do is make a
 * refused delete known as refused, and then the announcement is withdrawn.
 */
export async function deletePasskeyUnlessOnlySecondFactor(
	ctx: GenericEndpointContext,
	passkeyId: string,
) {
	const { adapter } = ctx.context;
	const options: PasskeyOptions | undefined =
		ctx.context.getPlugin("passkey")?.options;
	const userId = ctx.context.session?.user.id;
	const byId = [{ field: "id", value: passkeyId }];
	// Without the two-factor plugin no account is asked for a second step.
	if (
		!options?.secondFactor ||
		!userId ||
		!ctx.context.getPlugin("two-factor")
	) {
		await adapter.delete({ model: "passkey", where: byId });
		return;
	}
	const byUser = [{ field: "userId", value: userId }];

	/** Whether the account needs a passkey to take its second step. */
	const needsPasskey = async () => {
		const user = await adapter.findOne<{ twoFactorEnabled?: boolean | null }>({
			model: "user",
			where: [{ field: "id", value: userId }],
		});
		if (!user?.twoFactorEnabled) return false;
		const twoFactor: TwoFactorOptions | undefined =
			ctx.context.getPlugin("two-factor")?.options;
		if (twoFactor?.otpOptions?.sendOTP) return false;
		if (twoFactor?.totpOptions?.disable) return true;
		const row = await adapter.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: byUser,
		});
		// An app that was set up to the end, not a row of backup codes alone.
		return !(row && row.verified !== false && row.secret !== BACKUP_CODES_ONLY);
	};

	await withTwoFactorClaim(ctx, userId, async (held, claim) => {
		const pending = () =>
			APIError.from(
				"SERVICE_UNAVAILABLE",
				PASSKEY_ERROR_CODES.PASSKEY_REMOVAL_PENDING,
			);
		// The claim announces one removal. While one that did not go through
		// is in it, only that one can be asked for again.
		if (claim.removing !== null && claim.removing !== passkeyId) {
			throw pending();
		}
		// Gone already: by the removal that was announced for it, which
		// taking the claim just carried through, or by another request. That
		// is what was asked for, and no reason to count what is left.
		if (!(await adapter.findOne({ model: "passkey", where: byId }))) return;
		// A removal that is asked for again was let through when it was
		// announced, and its passkey has not counted since.
		if (
			claim.removing === null &&
			(await needsPasskey()) &&
			(await adapter.count({ model: "passkey", where: byUser })) <= 1
		) {
			throw APIError.from(
				"BAD_REQUEST",
				PASSKEY_ERROR_CODES.ONLY_SECOND_FACTOR,
			);
		}
		held();
		// A delete cannot be made conditional on the claim, so it is announced
		// in it first, and from then on the passkey counts for nothing: if the
		// delete is still on its way when the claim runs out, whoever takes
		// the account over decides without it. Nothing that can fail stands
		// between the two.
		await claim.removingPasskey(passkeyId);
		// Where the adapter runs real transactions the delete gets one of its
		// own. A statement that fails inside it is rolled back with it, so it
		// is known not to be on its way: that is an answer. A failure to commit
		// is not, and neither is any failure without a transaction.
		const transactional =
			typeof adapter.options?.adapterConfig.transaction === "function";
		let refused = false;
		const remove = async () => {
			refused = false;
			if (!transactional) {
				await adapter.delete({ model: "passkey", where: byId });
				return;
			}
			await runWithTransaction(adapter, async () => {
				// An adapter may run this again after a transient abort: only
				// what the last run saw may be reported.
				refused = false;
				try {
					await (
						await getCurrentAdapter(adapter)
					).delete({ model: "passkey", where: byId });
				} catch (error) {
					refused = true;
					throw error;
				}
			});
		};
		try {
			// Once more when it fails: most failures pass.
			await remove().catch(remove);
		} catch (error) {
			if (refused) {
				// The passkey is where it was and nothing is under way, so it
				// counts again and no other removal waits on it.
				ctx.context.logger.error(
					`Passkey ${passkeyId} of user ${userId} was not deleted: the database refused, and its transaction was rolled back.`,
					error,
				);
				await claim.removedPasskey();
				throw APIError.from(
					"CONFLICT",
					PASSKEY_ERROR_CODES.PASSKEY_NOT_REMOVED,
				);
			}
			// Refused, or still on its way: an error does not say which, so the
			// announcement stays, and the answer says what is known.
			ctx.context.logger.error(
				`Passkey ${passkeyId} of user ${userId} could not be deleted. Its removal stays announced in the account's claim.`,
				error,
			);
			throw pending();
		}
		await claim.removedPasskey();
	});
}

/**
 * Refuses a passkey sign in that would leave an account with two-factor on
 * signed in on one factor.
 *
 * Signing in with a passkey skips the second step. That is right when the
 * passkey checked who was holding it, with a PIN, a fingerprint or a face:
 * the key and one thing more. A key that was only touched is the key alone,
 * and with `secondFactor` on it is the very thing the second step asks for.
 *
 * An account without a password is let through. The second step is only ever
 * asked after a password, so it has no other way in to fall back on.
 */
export async function assertPasskeyAloneIsEnough(
	ctx: GenericEndpointContext,
	options: PasskeyOptions,
	userId: string,
	userVerified: boolean | undefined,
) {
	if (!options.secondFactor || userVerified === true) return;
	const { internalAdapter } = ctx.context;
	const user: (User & { twoFactorEnabled?: boolean | null }) | null =
		await internalAdapter.findUserById(userId);
	if (!user?.twoFactorEnabled) return;
	const accounts = await internalAdapter.findAccounts(userId);
	const hasPassword = accounts.some(
		(account) => account.providerId === "credential" && account.password,
	);
	if (!hasPassword) return;
	throw APIError.from(
		"UNAUTHORIZED",
		PASSKEY_ERROR_CODES.USER_VERIFICATION_REQUIRED,
	);
}

/**
 * Whether the passkey's removal is announced and not known to be done. Such a
 * passkey may still be in the database, and must not sign in or answer a
 * second step until a retry of its removal goes through.
 */
export async function isPasskeyBeingRemoved(
	ctx: GenericEndpointContext,
	passkey: { id: string; userId: string },
): Promise<boolean> {
	// Removals are announced in the two-factor plugin's claim only.
	if (!ctx.context.getPlugin("two-factor")) return false;
	const user = await ctx.context.adapter.findOne<{
		twoFactorClaim?: string | null;
	}>({
		model: "user",
		where: [{ field: "id", value: passkey.userId }],
	});
	return passkeyBeingRemoved(user?.twoFactorClaim) === passkey.id;
}
