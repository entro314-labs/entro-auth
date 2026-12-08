import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import type { dbsc } from ".";
import { DBSC_ERROR_CODES } from "./error-codes";
import { PACKAGE_VERSION } from "./version";

export { DBSC_ERROR_CODES } from "./error-codes";

/**
 * Adds the device-bound session field to the client's session type. The
 * browser handles registration and refresh itself, so there are no actions.
 */
export const dbscClient = () =>
	({
		id: "dbsc",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof dbsc>,
		$ERROR_CODES: DBSC_ERROR_CODES,
	}) satisfies EntroAuthClientPlugin;
