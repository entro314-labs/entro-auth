import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

/** The codes the Have I Been Pwned plugin answers a request with. */
export const HAVE_I_BEEN_PWNED_ERROR_CODES = defineErrorCodes({
	PASSWORD_COMPROMISED:
		"The password you entered has been compromised. Please choose a different password.",
});
