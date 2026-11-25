import type { TranslationDictionary } from "../types";

/**
 * English translations (default)
 */
export const en: TranslationDictionary = {
	USER_NOT_FOUND: "User not found",
	FAILED_TO_CREATE_USER: "Failed to create user",
	FAILED_TO_CREATE_SESSION: "Failed to create session",
	FAILED_TO_UPDATE_USER: "Failed to update user",
	FAILED_TO_DELETE_USER: "Failed to delete user",
	FAILED_TO_GET_SESSION: "Failed to get session",
	INVALID_PASSWORD: "Invalid password",
	INVALID_EMAIL: "Invalid email",
	INVALID_EMAIL_OR_PASSWORD: "Invalid email or password",
	INVALID_USER: "Invalid user",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Social account already linked",
	PROVIDER_NOT_FOUND: "Provider not found",
	INVALID_TOKEN: "Invalid token",
	TOKEN_EXPIRED: "Token expired",
	FAILED_TO_GET_USER_INFO: "Failed to get user info",
	USER_EMAIL_NOT_FOUND: "User email not found",
	EMAIL_NOT_VERIFIED: "Email not verified",
	PASSWORD_TOO_SHORT: "Password too short",
	PASSWORD_TOO_LONG: "Password too long",
	USER_ALREADY_EXISTS: "User already exists",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"User already exists. Use another email.",
	EMAIL_CAN_NOT_BE_UPDATED: "Email cannot be updated",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Credential account not found",
	SESSION_EXPIRED: "Session expired. Re-authenticate to perform this action.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "You can't unlink your last account",
	ACCOUNT_NOT_FOUND: "Account not found",
	USER_ALREADY_HAS_PASSWORD:
		"User already has a password. Provide that to delete the account.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Verification email isn't enabled",
	EMAIL_ALREADY_VERIFIED: "Email is already verified",
	EMAIL_MISMATCH: "Email mismatch",
	SESSION_NOT_FRESH: "Session is not fresh",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Linked account already exists",
	VALIDATION_ERROR: "Validation error",
	MISSING_FIELD: "Field is required",
	PASSWORD_ALREADY_SET: "User already has a password set",
	// Email OTP plugin
	OTP_EXPIRED: "OTP expired",
	INVALID_OTP: "Invalid OTP",
	TOO_MANY_ATTEMPTS: "Too many attempts",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"send email verification is not implemented",
	INVALID_OTP_TYPE: "Invalid OTP type",
	OTP_IS_HASHED: "OTP is hashed, cannot return the plain text OTP",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Change email with OTP is disabled",
	EMAIL_IS_THE_SAME: "Email is the same",
	CURRENT_EMAIL_OTP_REQUIRED: "OTP is required to verify current email",
	EMAIL_ALREADY_IN_USE: "Email already in use",
	OTP_VERIFICATION_FAILED: "Unable to complete OTP verification",
	// Two-factor plugin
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
	SECOND_FACTOR_REQUIRED:
		"This account has two-factor on. Check a code from its second step instead.",
};
