import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";

export const GENERIC_OAUTH_ERROR_CODES = defineErrorCodes({
	INVALID_OAUTH_CONFIGURATION: "Invalid OAuth configuration",
	TOKEN_URL_NOT_FOUND: "Invalid OAuth configuration. Token URL not found.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"The pushed authorization request failed",
	USER_INFO_SUBJECT_MISMATCH:
		"The UserInfo response and the ID token name different subjects",
});
