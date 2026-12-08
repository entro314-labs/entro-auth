import { base32 } from "./base32";
import { constantTimeEqual } from "./compare";
import { createHMAC } from "./hmac";

const defaultPeriod = 30;
const defaultDigits = 6;
/**
 * Web Crypto hash names mapped to the Key Uri Format `algorithm` values.
 *
 * @see https://www.rfc-editor.org/rfc/rfc6238#section-1.2
 */
const otpauthAlgorithms = {
	"SHA-1": "SHA1",
	"SHA-256": "SHA256",
	"SHA-512": "SHA512",
} as const;
const defaultHash = "SHA-1";
const hmac = createHMAC("SHA-1");

/**
 * Secrets stay as bytes so `url()` can encode them synchronously.
 * A `CryptoKey` only exposes its bytes when extractable and fixes its own hash.
 */
type OTPSecret = string | Uint8Array | ArrayBuffer;

async function generateHOTP(
	key: CryptoKey,
	{
		counter,
		digits,
	}: {
		counter: number;
		digits?: number;
	},
) {
	const _digits = digits ?? defaultDigits;
	if (_digits < 1 || _digits > 8) {
		throw new TypeError("Digits must be between 1 and 8");
	}
	const buffer = new ArrayBuffer(8);
	new DataView(buffer).setBigUint64(0, BigInt(counter), false);
	const bytes = new Uint8Array(buffer);
	const signature = await hmac.sign(key, bytes);
	const hmacResult = new Uint8Array(signature);
	// An HMAC is at least 20 bytes and the offset at most 15, so every index
	// below is inside it.
	const byteAt = (index: number) => {
		const byte = hmacResult[index];
		if (byte === undefined) throw new RangeError("HMAC shorter than expected");
		return byte;
	};
	const offset = byteAt(hmacResult.length - 1) & 0x0f;
	const truncated =
		((byteAt(offset) & 0x7f) << 24) |
		((byteAt(offset + 1) & 0xff) << 16) |
		((byteAt(offset + 2) & 0xff) << 8) |
		(byteAt(offset + 3) & 0xff);
	const otp = truncated % 10 ** _digits;
	return otp.toString().padStart(_digits, "0");
}

async function generateTOTP(
	key: CryptoKey,
	options?: {
		period?: number;
		digits?: number;
	},
) {
	const digits = options?.digits ?? defaultDigits;
	const period = options?.period ?? defaultPeriod;
	const milliseconds = period * 1000;
	const counter = Math.floor(Date.now() / milliseconds);
	return await generateHOTP(key, { counter, digits });
}

async function verifyTOTP(
	otp: string,
	{
		window = 1,
		digits = defaultDigits,
		key,
		period = defaultPeriod,
	}: {
		period?: number;
		window?: number;
		digits?: number;
		key: CryptoKey;
	},
) {
	const milliseconds = period * 1000;
	const counter = Math.floor(Date.now() / milliseconds);
	let matched = false;
	for (let i = -window; i <= window; i++) {
		const generatedOTP = await generateHOTP(key, {
			counter: counter + i,
			digits,
		});
		matched = constantTimeEqual(otp, generatedOTP) || matched;
	}
	return matched;
}

/**
 * Generate a QR code URL for the OTP secret
 */
function generateQRCode({
	issuer,
	account,
	secret,
	digits = defaultDigits,
	period = defaultPeriod,
	hash = defaultHash,
}: {
	issuer: string;
	account: string;
	secret: OTPSecret;
	digits?: number;
	period?: number;
	hash?: keyof typeof otpauthAlgorithms;
}) {
	const encodedIssuer = encodeURIComponent(issuer);
	const encodedAccountName = encodeURIComponent(account);
	const baseURI = `otpauth://totp/${encodedIssuer}:${encodedAccountName}`;
	const params = new URLSearchParams({
		secret: base32.encode(secret, {
			padding: false,
		}),
		issuer,
	});

	if (digits !== undefined) {
		params.set("digits", digits.toString());
	}
	if (period !== undefined) {
		params.set("period", period.toString());
	}
	if (hash !== defaultHash) {
		params.set("algorithm", otpauthAlgorithms[hash]);
	}
	return `${baseURI}?${params.toString()}`;
}

/**
 * Strings are used as UTF-8 bytes.
 * Decode encoded secrets, such as Base32, before passing them in.
 *
 * `hash` is HMAC-SHA-1 by default (RFC 4226); RFC 6238 also allows SHA-256 and
 * SHA-512 for `hotp`, `totp`, `verify` and `url`, and any other name
 * throws a `TypeError`. Not every authenticator app honors the URL's
 * `algorithm` parameter, so keep SHA-1 unless you control which apps scan the
 * code. Use a secret at least as long as the hash output: 20, 32 or 64 bytes.
 */
export const createOTP = (
	secret: OTPSecret,
	opts?: {
		digits?: number;
		period?: number;
		hash?: keyof typeof otpauthAlgorithms;
	},
) => {
	const digits = opts?.digits ?? defaultDigits;
	const period = opts?.period ?? defaultPeriod;
	const hash = opts?.hash ?? defaultHash;
	if (!Object.prototype.hasOwnProperty.call(otpauthAlgorithms, hash)) {
		throw new TypeError(`Unsupported OTP hash: ${hash}`);
	}
	const { importKey } = createHMAC(hash);
	return {
		hotp: async (counter: number) => {
			const key = await importKey(secret, "sign");
			return generateHOTP(key, { counter, digits });
		},
		totp: async () => {
			const key = await importKey(secret, "sign");
			return generateTOTP(key, { digits, period });
		},
		verify: async (otp: string, options?: { window?: number }) => {
			const key = await importKey(secret, "sign");
			return verifyTOTP(otp, { key, digits, period, ...options });
		},
		url: (issuer: string, account: string) => {
			return generateQRCode({
				issuer,
				account,
				secret,
				digits,
				period,
				hash,
			});
		},
	};
};
