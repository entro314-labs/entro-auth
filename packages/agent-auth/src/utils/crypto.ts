import { hasPrivateJwkMember } from "@entro-auth/core/oauth2/internal";
import { base64Url } from "@entro-auth/core/utils/base64";
import { isRecord } from "@entro-auth/core/utils/is-record";
import {
	exportJWK,
	generateKeyPair,
	importJWK,
	errors as joseErrors,
	jwtVerify,
	SignJWT,
} from "jose";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { AgentJWK } from "../types";

/**
 * ML-DSA parameter sets (FIPS 204) an agent or host key may use, as JWK key
 * type `AKP` with one of these in its required `alg` (RFC 9964). They are
 * accepted only when listed in `allowedKeyAlgorithms` and the runtime's Web
 * Crypto API verifies ML-DSA.
 */
export const ML_DSA_ALGORITHMS = [
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
] as const;
export type MlDsaAlgorithm = (typeof ML_DSA_ALGORITHMS)[number];

export function isMlDsaAlgorithm(value: unknown): value is MlDsaAlgorithm {
	return (ML_DSA_ALGORITHMS as readonly unknown[]).includes(value);
}

const EC_ALGORITHM_BY_CURVE: Record<string, string> = {
	"P-256": "ES256",
	"P-384": "ES384",
	"P-521": "ES512",
};
const OKP_CURVES = ["Ed25519", "Ed448"];

/**
 * What a public key resolves to: the name `allowedKeyAlgorithms` lists it under
 * (a curve, `"RSA"`, or an ML-DSA parameter set) and the JWS algorithm it
 * verifies with. A key that resolves to neither is refused:
 * `"invalid_public_key"` for a malformed key or one carrying private key
 * material, `"unsupported_algorithm"` for a well-formed key of a type or
 * algorithm this plugin does not verify.
 */
export type KeyResolution =
	| { ok: true; name: string; alg: string }
	| {
			ok: false;
			error: "invalid_public_key" | "unsupported_algorithm";
			reason: string;
	  };

function hasMember(key: Record<string, unknown>, member: string): boolean {
	return typeof key[member] === "string" && key[member].length > 0;
}

/**
 * Resolves a public JWK by its `kty` first, then its `crv` or `alg`. Nothing
 * falls back to another algorithm: a key whose members disagree (an `alg` that
 * is not the one its type and curve verify with, a curve on a key type without
 * curves) is refused, so the algorithm never comes from the JWT header or a
 * guess (§5.1).
 */
export function resolveKeyAlgorithm(key: unknown): KeyResolution {
	if (!isRecord(key)) {
		return {
			ok: false,
			error: "invalid_public_key",
			reason: "Key is not a JWK object",
		};
	}
	const kty = key.kty;
	const crv = key.crv;
	const alg = key.alg;
	const invalid = (reason: string): KeyResolution => ({
		ok: false,
		error: "invalid_public_key",
		reason,
	});
	const unsupported = (reason: string): KeyResolution => ({
		ok: false,
		error: "unsupported_algorithm",
		reason,
	});
	const disagree = () =>
		invalid(`Key alg "${String(alg)}" does not match its kty "${String(kty)}"`);

	// A public key column never holds private or symmetric key material.
	if (hasPrivateJwkMember(key)) {
		return invalid("Key carries private key material");
	}

	switch (kty) {
		case "OKP": {
			if (typeof crv !== "string" || !OKP_CURVES.includes(crv)) {
				return unsupported(`Key curve "${String(crv)}" is not supported`);
			}
			if (!hasMember(key, "x")) return invalid("OKP key has no x");
			if (alg !== undefined && alg !== "EdDSA" && alg !== crv)
				return disagree();
			return { ok: true, name: crv, alg: "EdDSA" };
		}
		case "EC": {
			const curveAlg =
				typeof crv === "string" ? EC_ALGORITHM_BY_CURVE[crv] : undefined;
			if (typeof crv !== "string" || !curveAlg) {
				return unsupported(`Key curve "${String(crv)}" is not supported`);
			}
			if (!hasMember(key, "x") || !hasMember(key, "y")) {
				return invalid("EC key has no x or y");
			}
			if (alg !== undefined && alg !== curveAlg) return disagree();
			return { ok: true, name: crv, alg: curveAlg };
		}
		case "RSA": {
			if (crv !== undefined) return invalid("RSA key has a crv");
			if (!hasMember(key, "n") || !hasMember(key, "e")) {
				return invalid("RSA key has no n or e");
			}
			if (alg !== undefined && alg !== "RS256") return disagree();
			return { ok: true, name: "RSA", alg: "RS256" };
		}
		case "AKP": {
			// RFC 9964 §3: an AKP key is bound to the one algorithm in its `alg`.
			if (crv !== undefined) return invalid("AKP key has a crv");
			if (!isMlDsaAlgorithm(alg)) return disagree();
			if (!hasMember(key, "pub")) return invalid("AKP key has no pub");
			return { ok: true, name: alg, alg };
		}
		default:
			return invalid(`Key type "${String(kty)}" is not supported`);
	}
}

let mlDsaSupport: Promise<boolean> | undefined;

/**
 * One round trip through the path verification takes: generate an ML-DSA-44
 * key pair, export the public key as a JWK, import it from that JWK, and
 * verify a JWT signed with the private key.
 */
async function mlDsaRoundTrip(): Promise<boolean> {
	const alg = "ML-DSA-44";
	const { publicKey, privateKey } = await generateKeyPair(alg, {
		extractable: true,
	});
	const imported = await importPublicKey(await exportJWK(publicKey), alg);
	if (!imported.ok) return false;
	const jwt = await new SignJWT({})
		.setProtectedHeader({ alg })
		.sign(privateKey);
	await jwtVerify(jwt, imported.key, { algorithms: [alg] });
	return true;
}

/**
 * Finds out, once per process, whether this runtime's Web Crypto API has
 * ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with
 * the `webcrypto_modern_algorithms` compatibility flag), by the path
 * verification takes: generating, exporting, importing from a JWK, signing and
 * verifying. `false` is the finding, not a failure.
 */
export function detectMlDsaSupport(): Promise<boolean> {
	mlDsaSupport ??= mlDsaRoundTrip().catch(() => false);
	return mlDsaSupport;
}

/** Base64url-encode a Uint8Array without padding. */
function base64url(bytes: Uint8Array): string {
	return base64Url.encode(bytes, { padding: false });
}

/**
 * The base64url SHA-256 digest of `bytes`: a JWT's `ath` (the request body)
 * and `htq` (the query string) are compared with it.
 */
export async function sha256Base64url(
	bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
	const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
	return base64url(new Uint8Array(digest));
}

/** RSA keys shorter than this are refused (RFC 7518 §3.3). */
const MIN_RSA_MODULUS_LENGTH = 2048;

/**
 * Imports a resolved public key for verification. A key that the runtime
 * cannot import (a truncated `pub` or `x`, an EC point off its curve), that is
 * not a public key, or an RSA key under 2048 bits is refused with a reason:
 * such a key would fail on every request that uses it.
 */
export async function importPublicKey(
	key: Record<string, unknown>,
	alg: string,
): Promise<{ ok: true; key: CryptoKey } | { ok: false; reason: string }> {
	let imported: CryptoKey | Uint8Array;
	try {
		imported = await importJWK(key, alg);
	} catch (error) {
		return {
			ok: false,
			reason: `Key cannot be imported for ${alg}: ${error instanceof Error ? error.message : String(error)}`,
		};
	}
	if (imported instanceof Uint8Array || imported.type !== "public") {
		return { ok: false, reason: "Key is not a public key" };
	}
	const { algorithm } = imported;
	if (
		"modulusLength" in algorithm &&
		typeof algorithm.modulusLength === "number" &&
		algorithm.modulusLength < MIN_RSA_MODULUS_LENGTH
	) {
		return {
			ok: false,
			reason: `RSA key is ${algorithm.modulusLength} bits; at least ${MIN_RSA_MODULUS_LENGTH} are required`,
		};
	}
	return { ok: true, key: imported };
}

/**
 * Reads a key stored as JSON in a host or agent row. A value that is not JSON
 * or not a JWK object (rows from earlier versions, or edited by hand) is
 * refused with 401 `invalid_public_key`, like any other unusable key.
 */
export function parseStoredPublicKey(
	value: string | null | undefined,
): AgentJWK {
	let parsed: unknown;
	try {
		parsed = JSON.parse(value ?? "");
	} catch {
		throw agentError(
			"UNAUTHORIZED",
			ERR.INVALID_PUBLIC_KEY,
			"The stored key is not valid JSON.",
		);
	}
	if (!isRecord(parsed) || typeof parsed.kty !== "string") {
		throw agentError(
			"UNAUTHORIZED",
			ERR.INVALID_PUBLIC_KEY,
			"The stored key is not a JWK object.",
		);
	}
	return { ...parsed, kty: parsed.kty };
}

export interface VerifyJWTOptions {
	jwt: string;
	publicKey: AgentJWK;
	/** Maximum acceptable age in seconds. */
	maxAge: number;
	/**
	 * The deployment's `allowedKeyAlgorithms`, as `init` left them. A key is
	 * verified only when its algorithm is listed, wherever the key came from
	 * (request body, host JWT, stored row, JWKS), so a deployment accepts
	 * exactly what its discovery document advertises.
	 */
	allowedAlgorithms: string[];
}

/**
 * Verify a JWT against a public key and return the payload,
 * or `null` if verification fails for a legitimate JOSE reason.
 *
 * The algorithm is always derived from the key, never from the
 * JWT header, to prevent algorithm confusion attacks (§5.1). A key
 * that resolves to no algorithm is refused with an `UNAUTHORIZED`
 * error rather than verified with a guessed one.
 */
export async function verifyJWT(
	opts: VerifyJWTOptions,
): Promise<Record<string, unknown> | null> {
	const resolved = resolveKeyAlgorithm(opts.publicKey);
	if (!resolved.ok) {
		throw agentError(
			"UNAUTHORIZED",
			resolved.error === "invalid_public_key"
				? ERR.INVALID_PUBLIC_KEY
				: ERR.UNSUPPORTED_ALGORITHM,
			resolved.reason,
		);
	}
	if (!opts.allowedAlgorithms.includes(resolved.name)) {
		throw agentError(
			"UNAUTHORIZED",
			ERR.UNSUPPORTED_ALGORITHM,
			`Key algorithm "${resolved.name}" is not allowed. Accepted: ${opts.allowedAlgorithms.join(", ")}`,
		);
	}
	const imported = await importPublicKey(opts.publicKey, resolved.alg);
	if (!imported.ok) {
		throw agentError("UNAUTHORIZED", ERR.INVALID_PUBLIC_KEY, imported.reason);
	}
	try {
		const { payload } = await jwtVerify(opts.jwt, imported.key, {
			maxTokenAge: `${opts.maxAge}s`,
			algorithms: [resolved.alg],
		});
		return payload as Record<string, unknown>;
	} catch (err) {
		if (err instanceof joseErrors.JOSEError) return null;
		throw err;
	}
}
