import { toBufferSource } from "./bytes";
import type { ExportKeyFormat, MLKEMParameterSet, TypedArray } from "./type";
import { getWebcryptoSubtle } from "./webcrypto";

// TypeScript's DOM types do not declare the KEM methods or key usages yet.
type KEMUsage =
	| "encapsulateBits"
	| "decapsulateBits"
	| "encapsulateKey"
	| "decapsulateKey";
type SharedKeyAlgorithm = Parameters<SubtleCrypto["importKey"]>[2];
type KEMSubtle = SubtleCrypto & {
	generateKey(
		algorithm: AlgorithmIdentifier,
		extractable: boolean,
		keyUsages: KEMUsage[],
	): Promise<CryptoKeyPair>;
	importKey(
		format: "pkcs8" | "spki",
		keyData: BufferSource,
		algorithm: AlgorithmIdentifier,
		extractable: boolean,
		keyUsages: KEMUsage[],
	): Promise<CryptoKey>;
	encapsulateBits(
		algorithm: AlgorithmIdentifier,
		encapsulationKey: CryptoKey,
	): Promise<{ sharedKey: ArrayBuffer; ciphertext: ArrayBuffer }>;
	decapsulateBits(
		algorithm: AlgorithmIdentifier,
		decapsulationKey: CryptoKey,
		ciphertext: BufferSource,
	): Promise<ArrayBuffer>;
	encapsulateKey(
		algorithm: AlgorithmIdentifier,
		encapsulationKey: CryptoKey,
		sharedKeyAlgorithm: SharedKeyAlgorithm,
		extractable: boolean,
		keyUsages: KeyUsage[],
	): Promise<{ sharedKey: CryptoKey; ciphertext: ArrayBuffer }>;
	decapsulateKey(
		algorithm: AlgorithmIdentifier,
		decapsulationKey: CryptoKey,
		ciphertext: BufferSource,
		sharedKeyAlgorithm: SharedKeyAlgorithm,
		extractable: boolean,
		keyUsages: KeyUsage[],
	): Promise<CryptoKey>;
};

function getKEMSubtle() {
	const subtle = getWebcryptoSubtle() as KEMSubtle;
	if (typeof subtle.encapsulateBits !== "function") {
		throw new Error(
			"ML-KEM is not supported: crypto.subtle.encapsulateBits is not available in this runtime",
		);
	}
	return subtle;
}

const parameterSets: Record<MLKEMParameterSet, true> = {
	"ML-KEM-768": true,
	"ML-KEM-1024": true,
};

// Never run another algorithm, whether the name comes from the caller or a key.
function checkParameterSet(name: string) {
	if (!Object.hasOwn(parameterSets, name)) {
		throw new TypeError(
			`Expected an ML-KEM-768 or ML-KEM-1024 key, got ${name}`,
		);
	}
	return name;
}

/**
 * ML-KEM key encapsulation (FIPS 203), the post-quantum replacement for
 * `rsa.encrypt`. The sender encapsulates a random 32-byte shared key with the
 * recipient's public key and sends the ciphertext; the recipient decapsulates
 * it with the private key. Derive encryption keys from the shared key with
 * HKDF. ML-KEM does not authenticate the sender: sign with `mlDsa` when that
 * matters.
 *
 * Needs the runtime's Web Crypto API to have the post-quantum algorithms:
 * Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, or Cloudflare
 * Workers with the `webcrypto_modern_algorithms` compatibility flag. Elsewhere
 * each call rejects; nothing is checked at import.
 */
export const mlKem = {
	/**
	 * Generates a key pair: the private key as seed-only PKCS#8, the public key
	 * as SPKI.
	 */
	generateKeyPair: async (parameterSet: MLKEMParameterSet = "ML-KEM-768") => {
		const subtle = getKEMSubtle();
		const keyPair = await subtle.generateKey(
			{
				name: checkParameterSet(parameterSet),
			},
			true,
			["encapsulateBits", "decapsulateBits"],
		);
		const [privateKey, publicKey] = await Promise.all([
			subtle.exportKey("pkcs8", keyPair.privateKey),
			subtle.exportKey("spki", keyPair.publicKey),
		]);
		return { privateKey, publicKey };
	},
	/**
	 * Imports a seed-only PKCS#8 private key of the given parameter set, for
	 * `decapsulate` and `decapsulateKey`.
	 */
	importPrivateKey: async (
		privateKey: ArrayBuffer | TypedArray,
		parameterSet: MLKEMParameterSet,
		extractable = false,
	): Promise<CryptoKey> => {
		return await getKEMSubtle().importKey(
			"pkcs8",
			toBufferSource(privateKey),
			{
				name: checkParameterSet(parameterSet),
			},
			extractable,
			["decapsulateBits", "decapsulateKey"],
		);
	},
	/**
	 * Imports an SPKI public key of the given parameter set, for `encapsulate`
	 * and `encapsulateKey`.
	 */
	importPublicKey: async (
		publicKey: ArrayBuffer | TypedArray,
		parameterSet: MLKEMParameterSet,
		extractable = false,
	): Promise<CryptoKey> => {
		return await getKEMSubtle().importKey(
			"spki",
			toBufferSource(publicKey),
			{
				name: checkParameterSet(parameterSet),
			},
			extractable,
			["encapsulateBits", "encapsulateKey"],
		);
	},
	/**
	 * Encapsulates a new shared key: send `ciphertext` to the recipient, keep
	 * `sharedKey` (32 bytes) secret.
	 */
	encapsulate: async (publicKey: CryptoKey) => {
		return await getKEMSubtle().encapsulateBits(
			{
				name: checkParameterSet(publicKey.algorithm.name),
			},
			publicKey,
		);
	},
	/**
	 * Recovers the shared key from a ciphertext. A modified ciphertext of the
	 * right length does not throw: it yields a different key, so decryption
	 * with it fails.
	 */
	decapsulate: async (
		privateKey: CryptoKey,
		ciphertext: ArrayBuffer | TypedArray,
	): Promise<ArrayBuffer> => {
		return await getKEMSubtle().decapsulateBits(
			{
				name: checkParameterSet(privateKey.algorithm.name),
			},
			privateKey,
			toBufferSource(ciphertext),
		);
	},
	/**
	 * `encapsulate`, with the shared key returned as a non-extractable
	 * `CryptoKey` for the given algorithm and usages (such as `"HKDF"` and
	 * `["deriveKey"]`).
	 */
	encapsulateKey: async (
		publicKey: CryptoKey,
		sharedKeyAlgorithm: SharedKeyAlgorithm,
		usages: KeyUsage[],
	) => {
		return await getKEMSubtle().encapsulateKey(
			{
				name: checkParameterSet(publicKey.algorithm.name),
			},
			publicKey,
			sharedKeyAlgorithm,
			false,
			usages,
		);
	},
	/**
	 * `decapsulate`, with the shared key returned as a non-extractable
	 * `CryptoKey` for the given algorithm and usages.
	 */
	decapsulateKey: async (
		privateKey: CryptoKey,
		ciphertext: ArrayBuffer | TypedArray,
		sharedKeyAlgorithm: SharedKeyAlgorithm,
		usages: KeyUsage[],
	): Promise<CryptoKey> => {
		return await getKEMSubtle().decapsulateKey(
			{
				name: checkParameterSet(privateKey.algorithm.name),
			},
			privateKey,
			toBufferSource(ciphertext),
			sharedKeyAlgorithm,
			false,
			usages,
		);
	},
	/**
	 * Exports a key imported as extractable, as PKCS#8, SPKI or (where the
	 * runtime supports it) JWK.
	 */
	exportKey: async <E extends Exclude<ExportKeyFormat, "raw">>(
		key: CryptoKey,
		format: E,
	): Promise<E extends "jwk" ? JsonWebKey : ArrayBuffer> => {
		checkParameterSet(key.algorithm.name);
		return (await getKEMSubtle().exportKey(format, key)) as E extends "jwk"
			? JsonWebKey
			: ArrayBuffer;
	},
};
