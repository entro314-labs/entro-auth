import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const WAITLIST_ERROR_CODES = defineErrorCodes({
	INVITATION_REQUIRED: "An invitation is required to sign up",
	INVALID_INVITATION: "The invitation is not valid or has expired",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "You are not allowed to manage the waitlist",
});
