import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import { PACKAGE_VERSION } from "../../version";
import type { waitlist } from ".";
import { WAITLIST_ERROR_CODES } from "./error-codes";

export * from "./error-codes";

export const waitlistClient = () => {
	return {
		id: "waitlist",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof waitlist>,
		$ERROR_CODES: WAITLIST_ERROR_CODES,
	} satisfies EntroAuthClientPlugin;
};
