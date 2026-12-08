// cspell:ignore COSEALG isPQCCOSEAlg
import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
import { mergeSchema } from "@entro314labs/entro-auth/db";
import { SettingsService } from "@simplewebauthn/server";
import { COSEALG, cose } from "@simplewebauthn/server/helpers";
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

// SimpleWebAuthn 14 exports COSE IDs but no list of verifiable algorithms.
// Keep this list aligned with its EC2, OKP, RSA, and AKP signature verifiers.
const verifiableAlgorithms = new Set<number>([
	COSEALG.EdDSA,
	COSEALG.ES256,
	COSEALG.ES384,
	COSEALG.ES512,
	COSEALG.PS256,
	COSEALG.PS384,
	COSEALG.PS512,
	COSEALG.RS256,
	COSEALG.RS384,
	COSEALG.RS512,
	COSEALG.RS1,
	COSEALG.ML_DSA_44,
	COSEALG.ML_DSA_65,
	COSEALG.ML_DSA_87,
]);

/**
 * Refuses a `registration.algorithms` list that would store passkeys nobody can
 * sign in with: with attestation "none", registration only checks the
 * algorithm ID, so an ID the verifier cannot handle (or ML-DSA on a runtime
 * without it) would be accepted at registration and fail at every sign-in.
 */
function assertVerifiableAlgorithms(ids: readonly number[] | undefined) {
	if (ids === undefined) return;
	const unsupported = ids.filter((id) => !verifiableAlgorithms.has(id));
	if (ids.length === 0 || unsupported.length > 0) {
		throw new EntroAuthError(
			`passkey: registration.algorithms must list one or more COSE algorithms SimpleWebAuthn can verify${unsupported.length > 0 ? `; unsupported: ${unsupported.join(", ")}` : ""}`,
		);
	}
	if (new Set(ids).size !== ids.length) {
		throw new EntroAuthError(
			"passkey: registration.algorithms must not repeat an algorithm",
		);
	}
	const mlDsaIDs = ids.filter(cose.isPQCCOSEAlg);
	if (mlDsaIDs.length > 0 && !SettingsService.runtimeSupportsPQC()) {
		throw new EntroAuthError(
			`passkey: registration.algorithms includes ML-DSA algorithms (${mlDsaIDs.join(", ")}) that this runtime cannot verify. Remove them or use a runtime with ML-DSA support.`,
		);
	}
}

export const passkey = (options?: PasskeyOptions | undefined) => {
	assertVerifiableAlgorithms(options?.registration?.algorithms);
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
