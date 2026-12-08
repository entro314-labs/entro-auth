import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

/** The codes the Sign-In With Ethereum plugin answers a request with. */
export const SIWE_ERROR_CODES = defineErrorCodes({
	// 250: a verification identifier holds 255 characters, less the "siwe:"
	// prefix the nonce is stored under.
	SIWE_INVALID_NONCE:
		"SIWE getNonce must return an ERC-4361 nonce: 8-250 alphanumeric characters.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Unauthorized: SIWE message does not match the expected nonce, domain, address, or chain ID",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Unauthorized: Invalid or expired nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Unauthorized: SIWE message has expired",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Unauthorized: SIWE message is not yet valid",
});
