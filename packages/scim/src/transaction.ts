import type { DBAdapter } from "entro-auth";
import { APIError } from "entro-auth/api";
import { SCIM_ERROR_CODES } from "./error-codes";

/** Error code when SCIM is asked to run without a native transaction. */
export const SCIM_REQUIRES_NATIVE_TRANSACTIONS =
	SCIM_ERROR_CODES.SCIM_REQUIRES_NATIVE_TRANSACTIONS.code;

export const SCIM_NATIVE_TRANSACTION_MESSAGE =
	SCIM_ERROR_CODES.SCIM_REQUIRES_NATIVE_TRANSACTIONS.message;

/** True when the adapter can run an interactive transaction callback. */
export function supportsNativeSCIMTransactions(
	adapter: Pick<DBAdapter, "options">,
): boolean {
	return typeof adapter.options?.adapterConfig.transaction === "function";
}

/** Rejects adapters whose transaction method is only the sequential fallback. */
export function assertNativeSCIMTransactions(
	adapter: Pick<DBAdapter, "options">,
): void {
	if (supportsNativeSCIMTransactions(adapter)) return;
	throw new APIError("NOT_IMPLEMENTED", {
		code: SCIM_REQUIRES_NATIVE_TRANSACTIONS,
		message: SCIM_NATIVE_TRANSACTION_MESSAGE,
	});
}
