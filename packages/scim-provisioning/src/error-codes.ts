import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";

/**
 * The errors this plugin raises, by code. An error's message says more than
 * the code's own text here: it names the target and, where it helps, what to
 * do next. Code that reacts to an error reads `code`; the message is for the
 * person reading a log or an administration screen.
 */
export const SCIM_PROVISIONING_ERROR_CODES = defineErrorCodes({
	SCIM_PROVISIONING_REGISTRY_NOT_ENABLED: "The target registry is not enabled",
	SCIM_PROVISIONING_SIGN_IN_REQUIRED: "Sign in to manage targets",
	SCIM_PROVISIONING_NOT_WHILE_IMPERSONATING:
		"Targets cannot be managed while impersonating",
	SCIM_PROVISIONING_SESSION_NOT_FRESH: "Sign in again to change targets",
	SCIM_PROVISIONING_NOT_ALLOWED: "Not allowed to manage this target",
	SCIM_PROVISIONING_DECOMMISSION_ROLE_REQUIRED:
		"Only those who may decommission the target may do this",
	SCIM_PROVISIONING_TARGET_NOT_FOUND: "Target not found",
	SCIM_PROVISIONING_SETTINGS_TOO_LARGE: "The target's settings are too large",
	SCIM_PROVISIONING_INVALID_TARGET: "Invalid target",
	SCIM_PROVISIONING_ORGANIZATION_REQUIRED: "organizationId is required",
	SCIM_PROVISIONING_ORGANIZATION_NOT_FOUND: "Organization not found",
	SCIM_PROVISIONING_REQUEST_ID_IN_USE: "requestId is in use",
	SCIM_PROVISIONING_REQUEST_ID_CREDENTIALS_UNREADABLE:
		"The target this requestId created has credentials that cannot be read",
	SCIM_PROVISIONING_REQUEST_ID_MISMATCH:
		"requestId was already used to create a different target",
	SCIM_PROVISIONING_REQUEST_ID_TARGET_REMOVED:
		"The target this requestId created was removed",
	SCIM_PROVISIONING_TARGET_LIMIT_REACHED:
		"The organization has the maximum number of targets",
	SCIM_PROVISIONING_TARGET_TYPE_IMMUTABLE: "A target's type cannot change",
	SCIM_PROVISIONING_CREDENTIALS_REQUIRED_FOR_DESTINATION_CHANGE:
		"Changing where a target sends needs its credentials given again",
	SCIM_PROVISIONING_CREDENTIALS_UNREADABLE:
		"The target's stored credentials cannot be read",
	SCIM_PROVISIONING_DECOMMISSIONED_TARGET_CANNOT_MOVE:
		"A target being decommissioned cannot be pointed at another app",
	SCIM_PROVISIONING_TARGET_CHANGED: "The target was changed meanwhile",
	SCIM_PROVISIONING_ACCOUNTS_STILL_ACTIVE:
		"Accounts made through this target are still active at the app",
	SCIM_PROVISIONING_DECOMMISSION_NOT_ENABLED: "Decommissioning is not enabled",
	SCIM_PROVISIONING_FORGET_NEEDS_DECOMMISSION:
		"Accounts are forgotten only while a decommission runs, or once it is complete",
	SCIM_PROVISIONING_NO_DECOMMISSION_TO_CANCEL:
		"No decommission is running that can be cancelled",
	SCIM_PROVISIONING_PURGE_COMPLETE: "The target's purge is complete",
	SCIM_PROVISIONING_PURGE_NEEDS_COMPLETE_DECOMMISSION:
		"A purge comes after a complete decommission",
	SCIM_PROVISIONING_TARGET_DISABLED: "The target is disabled",
	SCIM_PROVISIONING_CONFIRMATION_REQUIRED: "Confirm the number of accounts",
	SCIM_PROVISIONING_DECOMMISSION_COMPLETE:
		"The target's decommission is complete",
	SCIM_PROVISIONING_DECOMMISSION_NOT_MARKED:
		"Mark the target `decommission: true` in its options first",
	SCIM_PROVISIONING_ORGANIZATION_TARGET_USE_REGISTRY:
		"The target is an organization's: decommission it through the registry",
	SCIM_PROVISIONING_AUDIT_NOT_ENABLED: "The audit history is not enabled",
	SCIM_PROVISIONING_INVALID_AUDIT_QUERY: "Invalid audit query",
	SCIM_PROVISIONING_WEBHOOK_HAS_NO_DRIFT:
		"A webhook receiver cannot be listed, so it has no drift to report",
	SCIM_PROVISIONING_UNKNOWN_CURSOR: "Unknown cursor",
});
