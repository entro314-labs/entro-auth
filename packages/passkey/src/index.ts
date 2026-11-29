import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { mergeSchema } from "@entro314labs/entro-auth/db";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import {
	deletePasskey,
	generatePasskeyAuthenticationOptions,
	generatePasskeyRegistrationOptions,
	listPasskeys,
	updatePasskey,
	verifyPasskeyAuthentication,
	verifyPasskeyRegistration,
} from "./routes";
import { schema } from "./schema";
import {
	generatePasskeySecondFactorOptions,
	verifyPasskeySecondFactor,
} from "./second-factor";
import type { Passkey, PasskeyOptions } from "./types";
import { wildcardHostCoversRpID } from "./utils";
import { PACKAGE_VERSION } from "./version";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		passkey: {
			creator: typeof passkey;
		};
	}
}

// The endpoints of this plugin answer with these, so they are part of the type
// of an auth instance. An application that exports its instance names them
// through this package, since it does not depend on `@simplewebauthn/server`.
export type {
	AuthenticationResponseJSON,
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/server";
export type { AndroidAssetLink } from "./android";
export { androidAssetLinks, androidPasskeyOrigin } from "./android";
export {
	commonAuthenticatorNames,
	getAuthenticatorName,
} from "./authenticator-metadata";
export { PASSKEY_ERROR_CODES } from "./error-codes";

const MAX_AGE_IN_SECONDS = 60 * 5; // 5 minutes

export const passkey = (options?: PasskeyOptions | undefined) => {
	const opts = {
		origin: null,
		...options,
		advanced: {
			webAuthnChallengeCookie: "entro-auth-passkey",
			...options?.advanced,
		},
	};

	return {
		id: "passkey",
		version: PACKAGE_VERSION,
		init(ctx) {
			// Kept on this instance's context, since one plugin result can be shared.
			return {
				context: {
					passkeyBaseURLFromRequest: !ctx.options.baseURL,
					passkeyWildcardCoversRpID: wildcardHostCoversRpID(
						opts,
						ctx.options.baseURL,
					),
				},
			};
		},
		endpoints: {
			generatePasskeyRegistrationOptions: generatePasskeyRegistrationOptions(
				opts,
				{ maxAgeInSeconds: MAX_AGE_IN_SECONDS },
			),
			generatePasskeyAuthenticationOptions:
				generatePasskeyAuthenticationOptions(opts, {
					maxAgeInSeconds: MAX_AGE_IN_SECONDS,
				}),
			verifyPasskeyRegistration: verifyPasskeyRegistration(opts),
			verifyPasskeyAuthentication: verifyPasskeyAuthentication(opts),
			generatePasskeySecondFactorOptions: generatePasskeySecondFactorOptions(
				opts,
				{ maxAgeInSeconds: MAX_AGE_IN_SECONDS },
			),
			verifyPasskeySecondFactor: verifyPasskeySecondFactor(opts),
			listPasskeys,
			deletePasskey,
			updatePasskey,
		},
		schema: mergeSchema(schema, options?.schema),
		$ERROR_CODES: PASSKEY_ERROR_CODES,
		options,
	} satisfies EntroAuthPlugin;
};

export type { Passkey, PasskeyOptions };
