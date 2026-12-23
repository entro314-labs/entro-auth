import { PRIVATE_KEY_JWT_SIGNING_ALGORITHMS } from "@entro-auth/core/oauth2";
import { hasPrivateJwkMember } from "@entro-auth/core/oauth2/internal";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { APIError } from "entro-auth/api";
import type { JSONWebKeySet } from "jose";
import { generateKeyPair } from "jose";
import type { OAuthClient } from "./types/oauth";

/** A client's inline public JWK Set, as registration and key rotation accept it. */
export type ClientJwks = NonNullable<OAuthClient["jwks"]>;

/** The most keys a client's JWK Set may hold, inline or fetched from `jwks_uri`. */
export const MAX_CLIENT_JWKS_KEYS = 100;
/** The most UTF-8 bytes a client's serialized JWK Set may take. */
export const MAX_CLIENT_JWKS_BYTES = 64 * 1024;

const utf8Encoder = new TextEncoder();

/**
 * Whether `serialized` is longer than {@link MAX_CLIENT_JWKS_BYTES} in UTF-8
 * bytes. A UTF-16 code unit encodes to between one and three UTF-8 bytes (a
 * surrogate pair: two units to four bytes), so `length <= bytes <= length * 3`
 * and most strings are settled without encoding them.
 */
export function exceedsMaxClientJwksStringBytes(serialized: string): boolean {
	if (serialized.length > MAX_CLIENT_JWKS_BYTES) return true;
	if (serialized.length * 3 <= MAX_CLIENT_JWKS_BYTES) return false;
	return utf8Encoder.encode(serialized).byteLength > MAX_CLIENT_JWKS_BYTES;
}

/** Whether `value` cannot be serialized within {@link MAX_CLIENT_JWKS_BYTES} UTF-8 bytes. */
export function exceedsMaxClientJwksBytes(value: unknown): boolean {
	let serialized: string | undefined;
	try {
		serialized = JSON.stringify(value);
	} catch {
		return true;
	}
	return (
		typeof serialized !== "string" ||
		exceedsMaxClientJwksStringBytes(serialized)
	);
}

const EC_PRIVATE_KEY_JWT_ALGORITHM_BY_CURVE = {
	"P-256": "ES256",
	"P-384": "ES384",
	"P-521": "ES512",
} as const satisfies Record<
	string,
	(typeof PRIVATE_KEY_JWT_SIGNING_ALGORITHMS)[number]
>;
const OKP_PRIVATE_KEY_JWT_SIGNING_CURVES = ["Ed25519"] as const;
/**
 * ML-DSA (RFC 9964) parameter sets a client may sign its assertions with. An
 * `AKP` key names one in its required `alg`. They are accepted and advertised
 * only where {@link detectMlDsaClientAssertionSupport} found that the runtime's
 * Web Crypto API verifies ML-DSA.
 */
const ML_DSA_CLIENT_ASSERTION_ALGORITHMS = [
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
] as const;
export type ClientAssertionSigningAlgorithm =
	| (typeof PRIVATE_KEY_JWT_SIGNING_ALGORITHMS)[number]
	| (typeof ML_DSA_CLIENT_ASSERTION_ALGORITHMS)[number];

let mlDsaSupport: Promise<boolean> | undefined;
let runtimeVerifiesMlDsa = false;

/**
 * Finds out, once per process, whether this runtime's Web Crypto API has
 * ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with
 * the `webcrypto_modern_algorithms` compatibility flag). Generating a throwaway
 * key pair is the check; a runtime that cannot is answered `false`, which is
 * the finding, not a failure. The provider's `init` runs it, so the answer is
 * in place before the first request.
 */
export function detectMlDsaClientAssertionSupport(): Promise<boolean> {
	mlDsaSupport ??= generateKeyPair("ML-DSA-44").then(
		() => true,
		() => false,
	);
	return mlDsaSupport.then((supported) => {
		runtimeVerifiesMlDsa = supported;
		return supported;
	});
}

/**
 * Algorithms the provider accepts on a `private_key_jwt` client assertion and
 * advertises in its metadata: the core RFC 7523 set, plus ML-DSA where the
 * runtime verifies it.
 */
export function getClientAssertionSigningAlgorithms(): ClientAssertionSigningAlgorithm[] {
	return runtimeVerifiesMlDsa
		? [
				...PRIVATE_KEY_JWT_SIGNING_ALGORITHMS,
				...ML_DSA_CLIENT_ASSERTION_ALGORITHMS,
			]
		: [...PRIVATE_KEY_JWT_SIGNING_ALGORITHMS];
}

export type PublicClientJwksValidationResult =
	| {
			valid: true;
			jwks: JSONWebKeySet;
	  }
	| {
			valid: false;
			error:
				| "jwks must be an RFC 7517 JWK Set object with a non-empty keys array"
				| "jwks must contain at most 100 keys"
				| "jwks must not exceed 64 KiB"
				| "jwks must contain only public asymmetric keys"
				| "jwks keys must be supported public JWKs with required key parameters"
				| "jwks key alg must be supported for private_key_jwt and compatible with its key type and signing curve";
	  };

function hasStringMember(
	key: Record<string, unknown>,
	memberName: string,
): boolean {
	return typeof key[memberName] === "string" && key[memberName].length > 0;
}

function isSupportedEcSigningCurve(
	curve: unknown,
): curve is keyof typeof EC_PRIVATE_KEY_JWT_ALGORITHM_BY_CURVE {
	return (
		typeof curve === "string" &&
		Object.prototype.hasOwnProperty.call(
			EC_PRIVATE_KEY_JWT_ALGORITHM_BY_CURVE,
			curve,
		)
	);
}

function isSupportedOkpSigningCurve(
	curve: unknown,
): curve is (typeof OKP_PRIVATE_KEY_JWT_SIGNING_CURVES)[number] {
	return OKP_PRIVATE_KEY_JWT_SIGNING_CURVES.some(
		(signingCurve) => signingCurve === curve,
	);
}

function isMlDsaClientAssertionAlgorithm(
	alg: unknown,
): alg is (typeof ML_DSA_CLIENT_ASSERTION_ALGORITHMS)[number] {
	return (
		runtimeVerifiesMlDsa &&
		ML_DSA_CLIENT_ASSERTION_ALGORITHMS.some((algorithm) => algorithm === alg)
	);
}

function isSupportedPublicJwk(key: Record<string, unknown>): boolean {
	switch (key.kty) {
		case "RSA":
			return hasStringMember(key, "n") && hasStringMember(key, "e");
		case "EC":
			return (
				isSupportedEcSigningCurve(key.crv) &&
				hasStringMember(key, "x") &&
				hasStringMember(key, "y")
			);
		case "OKP":
			return isSupportedOkpSigningCurve(key.crv) && hasStringMember(key, "x");
		case "AKP":
			// RFC 9964 §3: an AKP key is bound to one algorithm, so `alg` is required.
			return (
				isMlDsaClientAssertionAlgorithm(key.alg) && hasStringMember(key, "pub")
			);
		default:
			return false;
	}
}

function hasSupportedPrivateKeyJwtAlgorithm(
	key: Record<string, unknown>,
): boolean {
	if (key.alg === undefined) return true;
	if (
		typeof key.alg !== "string" ||
		!getClientAssertionSigningAlgorithms().some(
			(algorithm) => algorithm === key.alg,
		)
	) {
		return false;
	}

	switch (key.kty) {
		case "RSA":
			return key.alg.startsWith("RS") || key.alg.startsWith("PS");
		case "EC":
			return (
				isSupportedEcSigningCurve(key.crv) &&
				EC_PRIVATE_KEY_JWT_ALGORITHM_BY_CURVE[key.crv] === key.alg
			);
		case "OKP":
			return isSupportedOkpSigningCurve(key.crv) && key.alg === "EdDSA";
		case "AKP":
			return isMlDsaClientAssertionAlgorithm(key.alg);
		default:
			return false;
	}
}

/**
 * Validates an OAuth client's public asymmetric JWK set.
 *
 * This boundary accepts only the RFC 7517 `{ keys: [...] }` representation.
 * It performs no I/O and returns the validated set for downstream JOSE
 * verification.
 *
 * @internal
 */
export function validatePublicClientJwks(
	input: unknown,
): PublicClientJwksValidationResult {
	const keys =
		isRecord(input) && Array.isArray(input.keys) ? input.keys : undefined;
	if (!keys?.length) {
		return {
			valid: false,
			error:
				"jwks must be an RFC 7517 JWK Set object with a non-empty keys array",
		};
	}

	if (keys.length > MAX_CLIENT_JWKS_KEYS) {
		return {
			valid: false,
			error: "jwks must contain at most 100 keys",
		};
	}
	if (exceedsMaxClientJwksBytes(input)) {
		return {
			valid: false,
			error: "jwks must not exceed 64 KiB",
		};
	}

	if (!keys.every(isRecord)) {
		return {
			valid: false,
			error:
				"jwks keys must be supported public JWKs with required key parameters",
		};
	}
	if (keys.some((key) => key.kty === "oct" || hasPrivateJwkMember(key))) {
		return {
			valid: false,
			error: "jwks must contain only public asymmetric keys",
		};
	}

	// Keys this server cannot use are skipped, so a client can publish keys for
	// other algorithms beside the ones it signs with here.
	const supportedKeys = keys.filter(
		(key) =>
			isSupportedPublicJwk(key) && hasSupportedPrivateKeyJwtAlgorithm(key),
	);
	if (!supportedKeys.length) {
		return {
			valid: false,
			error: keys.some(isSupportedPublicJwk)
				? "jwks key alg must be supported for private_key_jwt and compatible with its key type and signing curve"
				: "jwks keys must be supported public JWKs with required key parameters",
		};
	}
	return {
		valid: true,
		jwks: { keys: supportedKeys } as JSONWebKeySet,
	};
}

/**
 * Throws `invalid_client_metadata` unless `jwks` is a public JWK Set that
 * {@link validatePublicClientJwks} accepts.
 */
export function assertValidClientJwks(jwks: ClientJwks) {
	const result = validatePublicClientJwks(jwks);
	if (!result.valid) {
		throw new APIError("BAD_REQUEST", {
			error: "invalid_client_metadata",
			error_description: result.error,
		});
	}
}
