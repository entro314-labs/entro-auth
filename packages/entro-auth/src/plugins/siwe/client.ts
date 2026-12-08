import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import { PACKAGE_VERSION } from "../../version";
import type { siwe } from ".";
import { SIWE_ERROR_CODES } from "./error-codes";

export { SIWE_ERROR_CODES } from "./error-codes";

export const siweClient = () => {
	return {
		id: "siwe",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof siwe>,
		pathMethods: {
			"/siwe/nonce": "POST",
			"/siwe/get-nonce": "POST",
		},
		$ERROR_CODES: SIWE_ERROR_CODES,
	} satisfies EntroAuthClientPlugin;
};
