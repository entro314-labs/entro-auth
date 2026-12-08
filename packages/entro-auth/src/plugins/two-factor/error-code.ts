import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const TWO_FACTOR_ERROR_CODES = defineErrorCodes({
	OTP_NOT_ENABLED: "OTP not enabled",
	OTP_NOT_CONFIGURED: "OTP is not available",
	OTP_HAS_EXPIRED: "OTP has expired",
	TOTP_NOT_ENABLED: "TOTP not enabled",
	TOTP_ALREADY_ENABLED: "TOTP is already enabled",
	TOTP_NOT_CONFIGURED: "TOTP is not available",
	PASSKEY_NOT_CONFIGURED: "Passkeys are not available as a second factor",
	PASSKEY_NOT_REGISTERED: "Register a passkey first",
	SETUP_ALREADY_STARTED:
		"Another two-factor setup was started at the same time. Start again.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Another change to this account's passkeys or two-factor is not done yet. Try again.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"This change to the account's two-factor took too long and was stopped. Check whether two-factor is on, then start again.",
	TWO_FACTOR_NOT_ENABLED: "Two factor isn't enabled",
	BACKUP_CODES_NOT_ENABLED: "Backup codes aren't enabled",
	INVALID_BACKUP_CODE: "Invalid backup code",
	INVALID_CODE: "Invalid code",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Too many attempts. Please request a new code.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Too many failed verification attempts. Your account is temporarily locked. Please try again later.",
	INVALID_TWO_FACTOR_COOKIE: "Invalid two factor cookie",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Failed to invalidate two-factor challenge",
	SECOND_FACTOR_REQUIRED:
		"This account has two-factor on. Check a code from its second step instead.",
	PROVIDER_NOT_LINKED:
		"This sign-in method is not linked to the account. Sign in another way, then link it from your account.",
});
