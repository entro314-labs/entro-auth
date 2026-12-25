import {
	constants,
	createDecipheriv,
	createPrivateKey,
	privateDecrypt,
} from "node:crypto";
import {
	concat,
	decodeBase64,
	decodeUtf8,
	inputError,
	reasonOf,
} from "./input";
import { child, NS, text } from "./saml";
import type { XmlElement } from "./saml";

const GCM = {
	[`${NS.xenc11}aes256-gcm`]: "aes-256-gcm",
	[`${NS.xenc11}aes192-gcm`]: "aes-192-gcm",
	[`${NS.xenc11}aes128-gcm`]: "aes-128-gcm",
} as const;

const CBC: Record<string, string> = {
	[`${NS.xenc}aes256-cbc`]: "aes-256-cbc",
	[`${NS.xenc}aes192-cbc`]: "aes-192-cbc",
	[`${NS.xenc}aes128-cbc`]: "aes-128-cbc",
};

const HASH: Record<string, string> = {
	[`${NS.ds}sha1`]: "sha1",
	[`${NS.xenc}sha256`]: "sha256",
	[`${NS.xenc}sha512`]: "sha512",
};

const algorithm = (el: XmlElement | undefined) =>
	el?.getAttribute("Algorithm") ?? undefined;
/** `aes256-gcm` of `http://www.w3.org/2009/xmlenc11#aes256-gcm`. */
const short = (uri: string | undefined) => uri?.split("#").at(-1) ?? "none";

/** The parts of an `EncryptedAssertion`, and what they say about how it was encrypted. */
export function readEncrypted(encryptedAssertion: XmlElement) {
	const data = child(encryptedAssertion, NS.xenc, "EncryptedData");
	// The key is in EncryptedData/KeyInfo, or beside EncryptedData (SAML Core §2.3.4).
	const key =
		child(child(data, NS.ds, "KeyInfo"), NS.xenc, "EncryptedKey") ??
		child(encryptedAssertion, NS.xenc, "EncryptedKey");
	if (!data || !key)
		throw inputError(
			"the EncryptedAssertion has no xenc:EncryptedData with an xenc:EncryptedKey",
		);
	const keyMethod = child(key, NS.xenc, "EncryptionMethod");
	const dataAlgorithm = algorithm(child(data, NS.xenc, "EncryptionMethod"));
	const keyAlgorithm = algorithm(keyMethod);
	const digest = algorithm(child(keyMethod, NS.ds, "DigestMethod"));
	const mgf = algorithm(child(keyMethod, NS.xenc11, "MGF"));
	return {
		data,
		key,
		dataAlgorithm,
		keyAlgorithm,
		digest,
		mgf,
		describe: {
			"Data algorithm": short(dataAlgorithm),
			"Key transport": `${short(keyAlgorithm)}${digest ? ` (${short(digest)})` : ""}`,
			Recipient: key.getAttribute("Recipient"),
		},
	};
}

type Encrypted = ReturnType<typeof readEncrypted>;

const cipherValue = (el: XmlElement) =>
	decodeBase64(
		text(child(child(el, NS.xenc, "CipherData"), NS.xenc, "CipherValue")) ?? "",
		"an xenc:CipherValue",
	);

function oaepHash({ keyAlgorithm, digest, mgf }: Encrypted): string {
	if (keyAlgorithm === `${NS.xenc}rsa-oaep-mgf1p`) {
		if (!digest || HASH[digest] === "sha1") return "sha1";
	} else if (keyAlgorithm === `${NS.xenc11}rsa-oaep`) {
		const hash = HASH[digest ?? `${NS.ds}sha1`];
		if (hash && (mgf ?? `${NS.xenc11}mgf1sha1`) === `${NS.xenc11}mgf1${hash}`)
			return hash;
	} else
		throw inputError(
			`unsupported key transport ${short(keyAlgorithm)} (RSA PKCS#1 v1.5 is insecure and is not decrypted)`,
		);
	// Node.js takes one hash for both.
	throw inputError(
		`unsupported key transport ${short(keyAlgorithm)} with digest ${short(digest)} and mask ${short(mgf)}: both must use one hash`,
	);
}

/** Decrypts an assertion with the service provider's private key; returns its XML. */
export function decryptAssertion(
	encrypted: Encrypted,
	privateKeyPem: string,
): string {
	const hash = oaepHash(encrypted);
	const value = cipherValue(encrypted.data);
	const encryptedKey = cipherValue(encrypted.key);
	let contentKey: Uint8Array;
	try {
		contentKey = privateDecrypt(
			{
				key: createPrivateKey(privateKeyPem),
				padding: constants.RSA_PKCS1_OAEP_PADDING,
				oaepHash: hash,
			},
			encryptedKey,
		);
	} catch (e) {
		throw inputError(
			`cannot decrypt the assertion's key: is --key the private key of the certificate it was encrypted for? (${reasonOf(e)})`,
		);
	}
	const uri = encrypted.dataAlgorithm ?? "";
	let plain: Uint8Array;
	try {
		const gcm = Object.entries(GCM).find(([known]) => known === uri)?.[1];
		if (gcm) {
			const decipher = createDecipheriv(
				gcm,
				contentKey,
				value.subarray(0, 12),
				{ authTagLength: 16 },
			);
			decipher.setAuthTag(value.subarray(-16));
			plain = concat([
				decipher.update(value.subarray(12, -16)),
				decipher.final(),
			]);
		} else {
			const cbc = CBC[uri];
			if (!cbc) throw new Error(`unsupported algorithm ${short(uri)}`);
			const decipher = createDecipheriv(
				cbc,
				contentKey,
				value.subarray(0, 16),
			).setAutoPadding(false);
			const padded = concat([
				decipher.update(value.subarray(16)),
				decipher.final(),
			]);
			// XML Encryption's padding: the last byte is its length, the others may be anything.
			const padding = padded.at(-1) ?? 0;
			if (padding < 1 || padding > 16) throw new Error("bad padding");
			plain = padded.subarray(0, -padding);
		}
	} catch (e) {
		throw inputError(`cannot decrypt the assertion: ${reasonOf(e)}`);
	}
	return decodeUtf8(plain, "the decrypted assertion");
}
