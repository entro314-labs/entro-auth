import { toBufferSource } from "./bytes";
import type { ExportKeyFormat, MLDSAParameterSet, TypedArray } from "./type";
import { getWebcryptoSubtle } from "./webcrypto";

// TypeScript's DOM types do not declare the ML-DSA context member yet.
type MLDSAParams = Algorithm & {
	context?: BufferSource;
};

const parameterSets: Record<MLDSAParameterSet, true> = {
	"ML-DSA-44": true,
	"ML-DSA-65": true,
	"ML-DSA-87": true,
};

// Never run another algorithm, whether the name comes from the caller or a key.
function checkParameterSet(name: string) {
	if (!Object.hasOwn(parameterSets, name)) {
		throw new TypeError(`Expected an ML-DSA key, got ${name}`);
	}
	return name;
}

/**
 * ML-DSA signatures (FIPS 204), the post-quantum replacement for `ecdsa` and
 * RSA signatures, with the same shape as `ecdsa`. Signing is pure ML-DSA, with
 * an empty context unless one is passed. Signatures are 2420, 3309 and 4627
 * bytes for ML-DSA-44, -65 and -87.
 *
 * Needs the runtime's Web Crypto API to have the post-quantum algorithms:
 * Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, or Cloudflare
 * Workers with the `webcrypto_modern_algorithms` compatibility flag. Elsewhere
 * each call rejects; nothing is checked at import.
 */
export const mlDsa = {
	/**
	 * Generates a key pair: the private key as seed-only PKCS#8, the public key
	 * as SPKI.
	 */
	generateKeyPair: async (parameterSet: MLDSAParameterSet) => {
		const subtle = getWebcryptoSubtle();
		const keyPair = (await subtle.generateKey(
			{
				name: checkParameterSet(parameterSet),
			},
			true,
			["sign", "verify"],
		)) as CryptoKeyPair;
		const [privateKey, publicKey] = await Promise.all([
			subtle.exportKey("pkcs8", keyPair.privateKey),
			subtle.exportKey("spki", keyPair.publicKey),
		]);
		return { privateKey, publicKey };
	},
	/**
	 * Imports a seed-only PKCS#8 private key for signing. A key encoded for
	 * another parameter set rejects with a `DataError`.
	 */
	importPrivateKey: async (
		privateKey: ArrayBuffer | TypedArray,
		parameterSet: MLDSAParameterSet,
		extractable = false,
	): Promise<CryptoKey> => {
		return await getWebcryptoSubtle().importKey(
			"pkcs8",
			toBufferSource(privateKey),
			{
				name: checkParameterSet(parameterSet),
			},
			extractable,
			["sign"],
		);
	},
	/**
	 * Imports an SPKI public key for verifying. A key encoded for another
	 * parameter set rejects with a `DataError`.
	 */
	importPublicKey: async (
		publicKey: ArrayBuffer | TypedArray,
		parameterSet: MLDSAParameterSet,
		extractable = false,
	): Promise<CryptoKey> => {
		return await getWebcryptoSubtle().importKey(
			"spki",
			toBufferSource(publicKey),
			{
				name: checkParameterSet(parameterSet),
			},
			extractable,
			["verify"],
		);
	},
	/**
	 * Imports an `AKP` JWK (RFC 9964), such as a key from a JWKS: with `priv` as
	 * a signing key, without it as a verifying key. A JWK whose `alg` is not the
	 * given parameter set rejects with a `DataError`.
	 *
	 * @see https://www.rfc-editor.org/rfc/rfc9964
	 */
	importJwk: async (
		jwk: JsonWebKey & { pub?: string; priv?: string },
		parameterSet: MLDSAParameterSet,
		extractable = false,
	): Promise<CryptoKey> => {
		return await getWebcryptoSubtle().importKey(
			"jwk",
			jwk,
			{
				name: checkParameterSet(parameterSet),
			},
			extractable,
			[jwk.priv !== undefined ? "sign" : "verify"],
		);
	},
	/**
	 * Signs with pure ML-DSA. Signatures are randomized. `context` (up to 255
	 * bytes) binds a signature to one purpose; leave it out for JOSE and COSE,
	 * which use the empty context.
	 */
	sign: async (
		privateKey: CryptoKey,
		data: ArrayBuffer | TypedArray | string,
		{
			context,
		}: {
			context?: ArrayBuffer | TypedArray;
		} = {},
	): Promise<ArrayBuffer> => {
		const params: MLDSAParams = {
			name: checkParameterSet(privateKey.algorithm.name),
			context: context && toBufferSource(context),
		};
		return await getWebcryptoSubtle().sign(
			params,
			privateKey,
			toBufferSource(data),
		);
	},
	/**
	 * Verifies a signature. Pass the `context` used for signing, if any. A key of
	 * another algorithm throws a `TypeError`.
	 */
	verify: async (
		publicKey: CryptoKey,
		{
			signature,
			data,
			context,
		}: {
			signature: ArrayBuffer | TypedArray;
			data: ArrayBuffer | TypedArray | string;
			context?: ArrayBuffer | TypedArray;
		},
	): Promise<boolean> => {
		const params: MLDSAParams = {
			name: checkParameterSet(publicKey.algorithm.name),
			context: context && toBufferSource(context),
		};
		return await getWebcryptoSubtle().verify(
			params,
			publicKey,
			toBufferSource(signature),
			toBufferSource(data),
		);
	},
	/**
	 * Exports a key imported as extractable, as PKCS#8, SPKI or JWK.
	 */
	exportKey: async <E extends Exclude<ExportKeyFormat, "raw">>(
		key: CryptoKey,
		format: E,
	): Promise<E extends "jwk" ? JsonWebKey : ArrayBuffer> => {
		checkParameterSet(key.algorithm.name);
		return (await getWebcryptoSubtle().exportKey(
			format,
			key,
		)) as E extends "jwk" ? JsonWebKey : ArrayBuffer;
	},
};
