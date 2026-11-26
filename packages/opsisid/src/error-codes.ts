import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

export const OPSISID_ERROR_CODES = defineErrorCodes({
	OPSISID_UNAVAILABLE: "OpsisID could not be reached or refused the request",
	WEBHOOK_NOT_CONFIGURED: "No OpsisID webhook secret is configured",
	INVALID_WEBHOOK_SIGNATURE: "The OpsisID webhook signature is invalid",
});
