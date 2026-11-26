import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import type { opsisid } from ".";
import { OPSISID_ERROR_CODES } from "./error-codes";
import { PACKAGE_VERSION } from "./version";

export * from "./error-codes";

/**
 * `authClient.opsisid.verify({ purpose, country, callbackURL })` sends the
 * signed-in user to OpsisID; `authClient.opsisid.verifications()` lists the
 * results. Sign-in goes through Generic OAuth's
 * `signIn.social({ provider: "opsisid" })`.
 */
export const opsisidClient = () => {
	return {
		id: "opsisid",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof opsisid>,
		$ERROR_CODES: OPSISID_ERROR_CODES,
		pathMethods: {
			"/opsisid/verifications": "GET",
		},
	} satisfies EntroAuthClientPlugin;
};
