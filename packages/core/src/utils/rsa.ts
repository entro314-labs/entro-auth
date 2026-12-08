import { toBufferSource } from "./bytes";
import type { RSAHash, RSAModulusLength } from "./type";
import { getWebcryptoSubtle } from "./webcrypto";

type ExportFormat = "jwk" | "spki" | "pkcs8";

const algorithmByUsage = {
	encrypt: "RSA-OAEP",
	decrypt: "RSA-OAEP",
	sign: "RSA-PSS",
	verify: "RSA-PSS",
} as const;

const keyPairGenerator =
	(
		name: (typeof algorithmByUsage)[keyof typeof algorithmByUsage],
		usages: KeyUsage[],
	) =>
	async (modulusLength: RSAModulusLength = 2048, hash: RSAHash = "SHA-256") => {
		return await getWebcryptoSubtle().generateKey(
			{
				name,
				modulusLength,
				publicExponent: new Uint8Array([0x01, 0x00, 0x01]),
				hash: { name: hash },
			},
			true,
			usages,
		);
	};

export const rsa = {
	/**
	 * Generates an extractable RSA-OAEP key pair for `encrypt` and `decrypt`,
	 * with a 2048-, 3072- or 4096-bit modulus (default 2048) and SHA-256 by
	 * default.
	 */
	generateKeyPair: keyPairGenerator("RSA-OAEP", ["encrypt", "decrypt"]),
	/**
	 * Generates an extractable RSA-PSS key pair for `sign` and `verify`; same
	 * parameters as `generateKeyPair`.
	 */
	generateSigningKeyPair: keyPairGenerator("RSA-PSS", ["sign", "verify"]),
	exportKey: async <E extends ExportFormat>(
		key: CryptoKey,
		format: E,
	): Promise<E extends "jwk" ? JsonWebKey : ArrayBuffer> => {
		return (await getWebcryptoSubtle().exportKey(
			format,
			key,
		)) as E extends "jwk" ? JsonWebKey : ArrayBuffer;
	},
	/**
	 * Imports a JWK for one usage: `encrypt` and `decrypt` import an RSA-OAEP
	 * key, `sign` and `verify` an RSA-PSS key. `hash` must match the JWK's
	 * `alg`, such as `"SHA-384"` for `PS384`. A JWK without `alg` or
	 * `key_ops` imports for either encryption or signing, so keep separate keys
	 * for each. A JWK with `ext: false` imports as non-extractable.
	 */
	importKey: async (
		key: JsonWebKey,
		usage: keyof typeof algorithmByUsage = "encrypt",
		hash: RSAHash = "SHA-256",
	) => {
		return await getWebcryptoSubtle().importKey(
			"jwk",
			key,
			{
				name: algorithmByUsage[usage],
				hash: { name: hash },
			},
			key.ext ?? true,
			[usage],
		);
	},
	/**
	 * Encrypts with RSA-OAEP. It takes at most 190 bytes with a 2048-bit key and
	 * SHA-256; encrypt larger data with AES-GCM or use `mlKem`.
	 */
	encrypt: async (
		key: CryptoKey,
		data: string | ArrayBuffer | ArrayBufferView,
	) => {
		return await getWebcryptoSubtle().encrypt(
			{ name: "RSA-OAEP" },
			key,
			toBufferSource(data),
		);
	},
	decrypt: async (key: CryptoKey, data: ArrayBuffer | ArrayBufferView) => {
		return await getWebcryptoSubtle().decrypt(
			{ name: "RSA-OAEP" },
			key,
			toBufferSource(data),
		);
	},
	/**
	 * Signs with RSA-PSS, with a key from `generateSigningKeyPair` or imported
	 * for `sign`. The salt length defaults to 32 bytes; for PS384 or PS512, use
	 * a SHA-384 or SHA-512 key and pass 48 or 64.
	 */
	sign: async (
		key: CryptoKey,
		data: string | ArrayBuffer | ArrayBufferView,
		saltLength = 32,
	) => {
		return await getWebcryptoSubtle().sign(
			{
				name: "RSA-PSS",
				saltLength,
			},
			key,
			toBufferSource(data),
		);
	},
	verify: async (
		key: CryptoKey,
		{
			signature,
			data,
			saltLength = 32,
		}: {
			signature: ArrayBuffer | ArrayBufferView | string;
			data: string | ArrayBuffer | ArrayBufferView | string;
			saltLength?: number;
		},
	) => {
		return await getWebcryptoSubtle().verify(
			{
				name: "RSA-PSS",
				saltLength,
			},
			key,
			toBufferSource(signature),
			toBufferSource(data),
		);
	},
};
