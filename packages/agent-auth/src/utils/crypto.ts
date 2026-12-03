import { base64Url } from "@entro314labs/entro-auth-core/utils/base64";
import { importJWK, errors as joseErrors, jwtVerify } from "jose";
import type { AgentJWK } from "../types";

const CRV_TO_ALG: Record<string, string> = {
	Ed25519: "EdDSA",
	Ed448: "EdDSA",
	"P-256": "ES256",
	"P-384": "ES384",
	"P-521": "ES512",
};

/** Derive the JWA algorithm identifier from a JWK's `crv` or `kty`. */
function resolveAlgorithm(key: AgentJWK): string {
	const curveAlgorithm = key.crv ? CRV_TO_ALG[key.crv] : undefined;
	if (curveAlgorithm) return curveAlgorithm;
	if (key.kty === "OKP") return "EdDSA";
	if (key.kty === "RSA") return "RS256";
	return "EdDSA";
}

/** Base64url-encode a Uint8Array without padding. */
function base64url(bytes: Uint8Array): string {
	return base64Url.encode(bytes, { padding: false });
}

/** SHA-256 hash of a request body, base64url-encoded (for DPoP `ath`). */
export async function hashRequestBody(body: string): Promise<string> {
	const digest = await globalThis.crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(body),
	);
	return base64url(new Uint8Array(digest));
}

export interface VerifyJWTOptions {
	jwt: string;
	publicKey: AgentJWK;
	/** Maximum acceptable age in seconds. */
	maxAge: number;
}

/**
 * Verify a JWT against a public key and return the payload,
 * or `null` if verification fails for a legitimate JOSE reason.
 *
 * The algorithm is always derived from the key, never from the
 * JWT header, to prevent algorithm confusion attacks (§5.1).
 */
export async function verifyJWT(
	opts: VerifyJWTOptions,
): Promise<Record<string, unknown> | null> {
	try {
		const alg = resolveAlgorithm(opts.publicKey);
		const key = await importJWK(opts.publicKey, alg);
		const { payload } = await jwtVerify(opts.jwt, key, {
			maxTokenAge: `${opts.maxAge}s`,
			algorithms: [alg],
		});
		return payload as Record<string, unknown>;
	} catch (err) {
		if (err instanceof joseErrors.JOSEError) return null;
		throw err;
	}
}
