import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const WAITLIST_ERROR_CODES = defineErrorCodes({
	INVITATION_REQUIRED: "An invitation is required to sign up",
	INVALID_INVITATION: "The invitation is not valid or has expired",
});
