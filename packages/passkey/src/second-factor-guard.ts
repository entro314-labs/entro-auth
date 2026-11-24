import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError } from "@entro-auth/core/error";
import type {
	TwoFactorOptions,
	TwoFactorTable,
} from "entro-auth/plugins/two-factor";
import { BACKUP_CODES_ONLY } from "entro-auth/plugins/two-factor";
import type { User } from "entro-auth/types";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { Passkey, PasskeyOptions } from "./types";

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
 * Two requests can remove an account's last two passkeys at the same moment,
 * each seeing the other's still there. Adapters run without transactions
 * unless they are asked to, so nothing can make one wait for the other.
 * The rule is therefore checked again after the delete, and a delete that
 * broke it is put back. Whatever the order, at least one passkey is left.
 * It comes back under the id it had, where the database takes one it is given.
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
	if (!options?.secondFactor || !userId) {
		await adapter.delete({ model: "passkey", where: byId });
		return;
	}
	const byUser = [{ field: "userId", value: userId }];
	const refuse = () =>
		APIError.from("BAD_REQUEST", PASSKEY_ERROR_CODES.ONLY_SECOND_FACTOR);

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
	const passkeysLeft = () => adapter.count({ model: "passkey", where: byUser });

	if ((await needsPasskey()) && (await passkeysLeft()) <= 1) throw refuse();
	const removed = await adapter.findOne<Passkey>({
		model: "passkey",
		where: byId,
	});
	await adapter.delete({ model: "passkey", where: byId });
	if (removed && (await passkeysLeft()) === 0 && (await needsPasskey())) {
		const { id: _id, ...withoutId } = removed;
		try {
			await adapter
				.create<Passkey>({
					model: "passkey",
					data: removed,
					forceAllowId: true,
				})
				// A database that numbers its own rows can refuse the old id: the
				// passkey then comes back under a new one, which changes nothing
				// about the key.
				.catch(() =>
					adapter.create<Omit<Passkey, "id">, Passkey>({
						model: "passkey",
						data: withoutId,
					}),
				);
		} catch (error) {
			// Nothing here can undo it: say exactly what is missing.
			ctx.context.logger.error(
				`Passkey ${passkeyId} of user ${userId} was removed while it was the account's only second factor and could not be put back. Two-factor is on with no passkey.`,
				error,
			);
			throw error;
		}
		throw refuse();
	}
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
