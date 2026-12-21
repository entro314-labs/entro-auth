import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";

export const AUDIT_LOG_ERROR_CODES = defineErrorCodes({
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"You are not allowed to read these audit log entries",
});
