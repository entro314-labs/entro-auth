import { describe, expect, it } from "vitest";
import { androidAssetLinks, androidPasskeyOrigin } from "./android";

const COUNTING = Array.from({ length: 32 }, (_, at) =>
	at.toString(16).padStart(2, "0").toUpperCase(),
).join(":");
const ALL_FF = Array.from({ length: 32 }, () => "FF").join(":");

/**
 * @see https://developer.android.com/identity/sign-in/credential-manager#verify-origin
 */
describe("android passkey origin", () => {
	it("names the app by the base64url of its certificate's SHA-256, without padding", () => {
		// Bytes 00 to 1F, encoded independently of the helper.
		expect(androidPasskeyOrigin(COUNTING)).toBe(
			"android:apk-key-hash:AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8",
		);
		// 32 bytes of FF: 42 times "_" and one "8", the URL-safe alphabet.
		expect(androidPasskeyOrigin(ALL_FF)).toBe(
			`android:apk-key-hash:${"_".repeat(42)}8`,
		);
	});

	it("takes the fingerprint in lower case and with space around it", () => {
		expect(androidPasskeyOrigin(` ${COUNTING.toLowerCase()}\n`)).toBe(
			androidPasskeyOrigin(COUNTING),
		);
	});

	it("refuses what is not a SHA-256 fingerprint", () => {
		// A SHA-1 fingerprint, which the same tools print beside it.
		const sha1 = Array.from({ length: 20 }, () => "AB").join(":");
		expect(() => androidPasskeyOrigin(sha1)).toThrow(/SHA-256/);
		expect(() => androidPasskeyOrigin(ALL_FF.replaceAll(":", ""))).toThrow(
			/SHA-256/,
		);
		expect(() => androidPasskeyOrigin("")).toThrow(/SHA-256/);
	});
});

/**
 * @see https://developer.android.com/identity/credential-manager/prerequisites#add-support-dal
 */
describe("android asset links", () => {
	it("lets the app use the site's passkeys, and nothing else", () => {
		expect(
			androidAssetLinks({
				packageName: "com.example.app",
				sha256Fingerprints: [COUNTING.toLowerCase(), ALL_FF],
			}),
		).toEqual([
			{
				relation: ["delegate_permission/common.get_login_creds"],
				target: {
					namespace: "android_app",
					package_name: "com.example.app",
					sha256_cert_fingerprints: [COUNTING, ALL_FF],
				},
			},
		]);
	});

	it("refuses a certificate it cannot name", () => {
		expect(() =>
			androidAssetLinks({
				packageName: "com.example.app",
				sha256Fingerprints: ["not-a-fingerprint"],
			}),
		).toThrow(/SHA-256/);
	});
});
