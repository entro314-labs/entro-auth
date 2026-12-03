import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
// cspell:ignore creds
import { base64Url } from "@entro314labs/entro-auth-core/utils/base64";

const FINGERPRINT = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/**
 * Normalizes the SHA-256 fingerprint of an Android signing certificate, as
 * Play Console and `keytool` print it: 32 pairs of hex digits with colons
 * between them, upper case.
 */
function normalizeFingerprint(sha256Fingerprint: string): string {
	const fingerprint = sha256Fingerprint.trim().toUpperCase();
	if (!FINGERPRINT.test(fingerprint)) {
		throw new EntroAuthError(
			"An Android certificate fingerprint is the SHA-256 of the signing certificate: 32 pairs of hex digits with colons between them.",
		);
	}
	return fingerprint;
}

/**
 * The origin an Android app reports for its passkey ceremonies. An Android app
 * has no web origin: the Credential Manager names it by the certificate the
 * build is signed with, as `android:apk-key-hash:` and the base64url of the
 * certificate's SHA-256.
 *
 * Add the result to the plugin's `origin` list, beside the site's own origin,
 * and serve {@link androidAssetLinks} from the site so Android ties the app to
 * the `rpID`.
 *
 * @param sha256Fingerprint The SHA-256 fingerprint of the signing certificate,
 * as Play Console and `keytool` print it (`AB:CD:…`, 32 pairs).
 *
 * @example
 * ```ts
 * passkey({
 *   rpID: "example.com",
 *   origin: ["https://example.com", androidPasskeyOrigin(fingerprint)],
 * });
 * ```
 *
 * @see https://developer.android.com/identity/sign-in/credential-manager#verify-origin
 */
export function androidPasskeyOrigin(sha256Fingerprint: string): string {
	const hex = normalizeFingerprint(sha256Fingerprint).replaceAll(":", "");
	const bytes = new Uint8Array(32);
	for (let at = 0; at < bytes.length; at++) {
		bytes[at] = Number.parseInt(hex.slice(at * 2, at * 2 + 2), 16);
	}
	return `android:apk-key-hash:${base64Url.encode(bytes, { padding: false })}`;
}

/**
 * One statement of a Digital Asset Links file.
 */
export interface AndroidAssetLink {
	relation: string[];
	target: {
		namespace: "android_app";
		package_name: string;
		sha256_cert_fingerprints: string[];
	};
}

/**
 * The Digital Asset Links statement that lets an Android app use the passkeys
 * of a site. Serve it as JSON at `/.well-known/assetlinks.json` on the host
 * the plugin's `rpID` names.
 *
 * It grants `get_login_creds` only, which is what passkeys need; add
 * `handle_all_urls` yourself if the app also opens the site's links.
 *
 * @param options.packageName The app's package name.
 * @param options.sha256Fingerprints The SHA-256 fingerprint of each certificate
 * a build of the app is signed with, as passed to {@link androidPasskeyOrigin}.
 *
 * @see https://developer.android.com/identity/credential-manager/prerequisites#add-support-dal
 */
export function androidAssetLinks(options: {
	packageName: string;
	sha256Fingerprints: string[];
}): AndroidAssetLink[] {
	return [
		{
			relation: ["delegate_permission/common.get_login_creds"],
			target: {
				namespace: "android_app",
				package_name: options.packageName,
				sha256_cert_fingerprints:
					options.sha256Fingerprints.map(normalizeFingerprint),
			},
		},
	];
}
