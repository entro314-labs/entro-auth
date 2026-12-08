import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth/client";
import type { DBFieldAttribute } from "@entro314labs/entro-auth/db";
import { SSO_ERROR_CODES } from "./error-codes";
import type { SSOPlugin } from "./index";
import { SAML_ERROR_CODES } from "./saml/error-codes";
import { PACKAGE_VERSION } from "./version";

export { SSO_ERROR_CODES } from "./error-codes";
export { SAML_ERROR_CODES } from "./saml/error-codes";

interface SSOClientOptions {
	domainVerification?:
		| {
				enabled: boolean;
		  }
		| undefined;
	schema?:
		| {
				ssoProvider?: {
					additionalFields?: {
						[key: string]: DBFieldAttribute;
					};
				};
		  }
		| undefined;
}

export const ssoClient = <CO extends SSOClientOptions>(
	options?: CO | undefined,
) => {
	return {
		id: "sso-client",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as SSOPlugin<{
			domainVerification: {
				enabled: CO["domainVerification"] extends { enabled: true }
					? true
					: false;
			};
			schema: CO["schema"];
		}>,
		pathMethods: {
			"/sso/providers": "GET",
			"/sso/get-provider": "GET",
		},
		$ERROR_CODES: { ...SSO_ERROR_CODES, ...SAML_ERROR_CODES },
	} satisfies EntroAuthClientPlugin;
};
