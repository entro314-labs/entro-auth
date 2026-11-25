import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const EMAIL_OTP_ERROR_CODES = defineErrorCodes({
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
});
