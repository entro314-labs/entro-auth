import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const PASSKEY_ERROR_CODES = defineErrorCodes({
	ORIGIN_NOT_CONFIGURED:
		"Passkey origin is not configured. Set the `origin` option of the passkey plugin or configure `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge not found",
	SIGN_IN_DISABLED: "Signing in with a passkey alone is turned off",
	SETUP_NOT_STARTED:
		"No two-factor setup by passkey is waiting to be finished.",
	USER_VERIFICATION_REQUIRED:
		"This account has two-factor on. Sign in with your password, or with a passkey that checks your PIN, fingerprint or face.",
	PASSKEY_REMOVAL_PENDING:
		"A passkey of this account is being removed, and the database has not confirmed it. It no longer counts as a passkey of the account. Ask for that removal again; no other passkey can be removed until it is through.",
	PASSKEY_NOT_REMOVED: "The passkey could not be removed. Nothing was changed.",
	ONLY_SECOND_FACTOR:
		"This passkey is the account's only second factor. Add another, or turn two-factor off, before removing it.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"You are not allowed to register this passkey",
	FAILED_TO_VERIFY_REGISTRATION: "Failed to verify registration",
	PASSKEY_NOT_FOUND: "Passkey not found",
	AUTHENTICATION_FAILED: "Authentication failed",
	UNABLE_TO_CREATE_SESSION: "Unable to create session",
	USER_NOT_FOUND: "User not found",
	FAILED_TO_UPDATE_PASSKEY: "Failed to update passkey",
	PREVIOUSLY_REGISTERED: "Previously registered",
	REGISTRATION_CANCELLED: "Registration cancelled",
	AUTH_CANCELLED: "Auth cancelled",
	UNKNOWN_ERROR: "Unknown error",
	SESSION_REQUIRED: "Passkey registration requires an authenticated session",
	RESOLVE_USER_REQUIRED:
		"Passkey registration requires either an authenticated session or a resolveUser callback when requireSession is false",
	RESOLVED_USER_INVALID: "Resolved user is invalid",
});
