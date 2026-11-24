import type {
	EntroAuthOptions,
	GenericEndpointContext,
} from "@entro-auth/core";
import { APIError, EntroAuthError } from "@entro-auth/core/error";
import type {
	TwoFactorOptions,
	TwoFactorTable,
} from "entro-auth/plugins/two-factor";
import {
	BACKUP_CODES_ONLY,
	withTwoFactorClaim,
} from "entro-auth/plugins/two-factor";
import type { User } from "entro-auth/types";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { PasskeyOptions } from "./types";

/**
 * Refuses to start `secondFactor` where no claim on an account can be one
 * request's alone: a database that numbers its own rows, and no secondary
 * storage. Without the claim, two requests could remove an account's last two
 * passkeys at the same moment.
 */
export function assertSecondFactorClaimable(
	options: PasskeyOptions,
	auth: Pick<EntroAuthOptions, "advanced" | "secondaryStorage">,
) {
	if (
		options.secondFactor &&
		auth.advanced?.database?.generateId === "serial" &&
		!auth.secondaryStorage
	) {
		throw new EntroAuthError(
			'passkey({ secondFactor: true }) cannot be used with `advanced.database.generateId: "serial"` unless a secondary storage is configured. It needs one of them to make sure an account is not left without its last passkey.',
		);
	}
}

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
 * (see `withTwoFactorClaim` in the two-factor plugin).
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

	await withTwoFactorClaim(ctx, userId, async (held) => {
		if (
			(await needsPasskey()) &&
			(await adapter.count({ model: "passkey", where: byUser })) <= 1
		) {
			throw APIError.from(
				"BAD_REQUEST",
				PASSKEY_ERROR_CODES.ONLY_SECOND_FACTOR,
			);
		}
		held();
		await adapter.delete({ model: "passkey", where: byId });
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
