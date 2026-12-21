import type { EntroAuthClientPlugin } from "@entro-auth/core";
import { PACKAGE_VERSION } from "../../version";
import type { auditLog } from ".";
import { AUDIT_LOG_ERROR_CODES } from "./error-codes";

export * from "./error-codes";

/**
 * The audit log's client: `authClient.auditLog.list`, which reads the signed-in
 * user's own entries, an organization's for its owners and administrators,
 * and everyone's for an administrator.
 */
export const auditLogClient = () => {
	return {
		id: "audit-log",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof auditLog>,
		$ERROR_CODES: AUDIT_LOG_ERROR_CODES,
	} satisfies EntroAuthClientPlugin;
};
