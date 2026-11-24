import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError } from "@entro-auth/core/error";
import type {
	TwoFactorOptions,
	TwoFactorTable,
} from "entro-auth/plugins/two-factor";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { PasskeyOptions } from "./types";

/**
 * Refuses to remove the last passkey of an account whose second step it is.
 *
 * With `secondFactor` on, an account with two-factor enabled is asked for a
 * second step after its password. If its last passkey went, and it has neither
 * an authenticator app nor a sent code to fall back on, nobody could take that
 * step and the account would be locked out.
 */
export async function assertNotOnlySecondFactor(ctx: GenericEndpointContext) {
	const options: PasskeyOptions | undefined =
		ctx.context.getPlugin("passkey")?.options;
	const user: { id: string; twoFactorEnabled?: boolean | null } | undefined =
		ctx.context.session?.user;
	if (!options?.secondFactor || !user?.twoFactorEnabled) return;

	const passkeys = await ctx.context.adapter.count({
		model: "passkey",
		where: [{ field: "userId", value: user.id }],
	});
	if (passkeys > 1) return;

	const twoFactor: TwoFactorOptions | undefined =
		ctx.context.getPlugin("two-factor")?.options;
	if (twoFactor?.otpOptions?.sendOTP) return;
	if (!twoFactor?.totpOptions?.disable) {
		const totp = await ctx.context.adapter.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
		});
		// As at sign in: only an abandoned enrollment does not count.
		if (totp && totp.verified !== false) return;
	}
	throw APIError.from("BAD_REQUEST", PASSKEY_ERROR_CODES.ONLY_SECOND_FACTOR);
}
