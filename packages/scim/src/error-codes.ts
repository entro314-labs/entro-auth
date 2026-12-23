import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";

/**
 * The errors of the managed-connection calls (`auth.api.createSCIMManagedConnection`
 * and its siblings) and of the transaction guard.
 *
 * Those calls are server-only: their errors reach the application's own code,
 * which acts on the code, and never a browser, so the language packs do not
 * carry them. The SCIM protocol endpoints are not in this list: they answer a
 * directory with RFC 7644 error bodies (`scimType`, `detail`).
 */
export const SCIM_ERROR_CODES = defineErrorCodes({
	SCIM_MANAGED_CONNECTIONS_NOT_CONFIGURED:
		"SCIM managed connections are not configured",
	SCIM_MANAGED_CONNECTION_NOT_FOUND: "Managed SCIM connection not found",
	SCIM_MANAGED_CONNECTION_NOT_ACTIVE: "Managed SCIM connection is not active",
	SCIM_MANAGED_CONNECTION_CHANGED:
		"Managed SCIM connection changed repeatedly during the operation",
	SCIM_MANAGED_CREATION_REQUEST_ID_CONFLICT:
		"Managed SCIM connection creation request ID already exists",
	SCIM_MANAGED_CREDENTIAL_NOT_ACTIVE: "Managed SCIM credential is not active",
	SCIM_MANAGED_CREDENTIAL_LIMIT_REACHED:
		"Managed SCIM connection has the maximum number of active credentials",
	SCIM_MANAGED_CREDENTIAL_EXPIRY_IN_PAST:
		"Managed SCIM credential expiry must be in the future",
	SCIM_MANAGED_CREDENTIAL_SCOPES_NOT_UNIQUE:
		"Managed SCIM credential scopes must be unique",
	SCIM_MANAGED_SCOPE_POLICY_INVALID:
		"Managed SCIM credential scope policy is invalid",
	SCIM_MANAGED_DECOMMISSION_NOT_STARTED:
		"Managed SCIM connection did not begin decommissioning",
	SCIM_REQUIRES_NATIVE_TRANSACTIONS:
		"The scim plugin requires a database adapter with native transaction support.",
});
