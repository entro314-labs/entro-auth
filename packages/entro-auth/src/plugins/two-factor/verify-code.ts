import { createAuthEndpoint } from "@entro314labs/entro-auth-core/api";
import { APIError } from "@entro314labs/entro-auth-core/error";
import * as z from "zod";
import type { BackupCodeOptions } from "./backup-codes";
import { storeRemainingBackupCodes, verifyBackupCode } from "./backup-codes";
import { BACKUP_CODES_ONLY } from "./constant";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";
import type { TOTPOptions } from "./totp";
import { verifyTOTPCode } from "./totp";
import type { TwoFactorTable } from "./types";
import {
	assertTwoFactorNotLocked,
	recordTwoFactorFailure,
	resetTwoFactorFailures,
	twoFactorIsOn,
} from "./verify-two-factor";

const verifyTwoFactorCodeBodySchema = z.object({
	userId: z.string().meta({
		description:
			'The user whose first factor the caller has already checked. Eg: "user-id"',
	}),
	code: z.string().meta({
		description:
			'The code from the authenticator app, or a backup code. Eg: "012345"',
	}),
	method: z.enum(["totp", "backup_code"]).meta({
		description:
			"What the code is: 'totp' for a code from the authenticator app, 'backup_code' for a backup code",
	}),
});

/**
 * The server-only check of a second-step code for a flow that has neither a
 * session nor the two-factor cookie of a browser sign-in, such as a sign-in
 * a native app or a CLI runs through the server.
 *
 * It follows the second step of a sign-in: two-factor must be on for the
 * account (read from the database), an authenticator app counts only once its
 * setup was finished, wrong codes count toward the account's lockout and a
 * right one clears it, and a backup code is spent. Like that step it turns
 * nothing on or off, so it takes no claim on the account: each of its writes
 * is one guarded write. It creates no session and sets no cookie.
 */
export function verifyTwoFactorCodeEndpoint(
	twoFactorTable: string,
	totpOptions: TOTPOptions | undefined,
	backupCodeOptions: BackupCodeOptions,
) {
	return createAuthEndpoint.serverOnly(
		{
			method: "POST",
			body: verifyTwoFactorCodeBodySchema,
		},
		async (ctx) => {
			const { userId, code, method } = ctx.body;
			if (method === "totp" && totpOptions?.disable) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TOTP_NOT_CONFIGURED,
				);
			}
			// An unknown user is answered as one without two-factor.
			if (!(await twoFactorIsOn(ctx, userId))) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TWO_FACTOR_NOT_ENABLED,
				);
			}
			const twoFactor = await ctx.context.adapter.findOne<TwoFactorTable>({
				model: twoFactorTable,
				where: [{ field: "userId", value: userId }],
			});
			if (!twoFactor) {
				throw APIError.from(
					"BAD_REQUEST",
					method === "totp"
						? TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED
						: TWO_FACTOR_ERROR_CODES.BACKUP_CODES_NOT_ENABLED,
				);
			}
			// A row without a secret holds backup codes only, and an app whose
			// setup was never finished is no second step (rows from before
			// `verified` was recorded read as finished).
			if (
				method === "totp" &&
				(twoFactor.secret === BACKUP_CODES_ONLY || twoFactor.verified === false)
			) {
				throw APIError.from(
					"BAD_REQUEST",
					TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED,
				);
			}
			await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
			if (method === "totp") {
				const valid = await verifyTOTPCode(
					ctx.context.secretConfig,
					twoFactor,
					code,
					totpOptions,
				);
				if (!valid) {
					await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
					throw APIError.from(
						"UNAUTHORIZED",
						TWO_FACTOR_ERROR_CODES.INVALID_CODE,
					);
				}
			} else {
				const result = await verifyBackupCode(
					{ backupCodes: twoFactor.backupCodes, code },
					ctx.context.secretConfig,
					backupCodeOptions,
				);
				if (!result.status || !result.updated) {
					await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
					throw APIError.from(
						"UNAUTHORIZED",
						TWO_FACTOR_ERROR_CODES.INVALID_BACKUP_CODE,
					);
				}
				await storeRemainingBackupCodes(
					ctx,
					twoFactorTable,
					twoFactor,
					result.updated,
					backupCodeOptions,
				);
			}
			await resetTwoFactorFailures(ctx, twoFactorTable, twoFactor);
			return ctx.json({ status: true });
		},
	);
}
