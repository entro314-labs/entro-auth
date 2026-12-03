/**
 * The Web Crypto `SubtleCrypto` of the runtime.
 *
 * @throws when the runtime has none
 */
export function getWebcryptoSubtle(): SubtleCrypto {
	const subtle = globalThis.crypto?.subtle;
	if (typeof subtle === "object" && subtle != null) return subtle;
	throw new Error("crypto.subtle must be defined");
}
