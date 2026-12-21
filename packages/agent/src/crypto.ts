import {
	calculateJwkThumbprint,
	exportJWK,
	generateKeyPair,
	importJWK,
	SignJWT,
} from "jose";
import type { AgentJWK, AgentKeyAlgorithm, Keypair } from "./types";
import { AgentAuthSDKError } from "./types";

const ML_DSA_ALGORITHMS = ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87"] as const;

function isMlDsaAlgorithm(
	value: unknown,
): value is (typeof ML_DSA_ALGORITHMS)[number] {
	return ML_DSA_ALGORITHMS.some((alg) => alg === value);
}

const EC_ALGORITHM_BY_CURVE: Record<string, string> = {
	"P-256": "ES256",
	"P-384": "ES384",
	"P-521": "ES512",
};

function unsupported(message: string): AgentAuthSDKError {
	return new AgentAuthSDKError("unsupported_algorithm", message);
}

/**
 * The JWS algorithm a key signs with, from its `kty` and then its `crv` or
 * `alg`. A key that names no algorithm the SDK signs with, or whose `alg`
 * disagrees with its type, is refused rather than signed as EdDSA.
 */
function resolveAlgorithm(key: AgentJWK): string {
	const alg = key.alg;
	let resolved: string | undefined;
	if (key.kty === "OKP" && (key.crv === "Ed25519" || key.crv === "Ed448")) {
		resolved =
			alg === undefined || alg === "EdDSA" || alg === key.crv
				? "EdDSA"
				: undefined;
	} else if (key.kty === "EC" && key.crv) {
		const curveAlg = EC_ALGORITHM_BY_CURVE[key.crv];
		resolved = alg === undefined || alg === curveAlg ? curveAlg : undefined;
	} else if (key.kty === "RSA") {
		resolved = alg === undefined || alg === "RS256" ? "RS256" : undefined;
	} else if (key.kty === "AKP" && isMlDsaAlgorithm(alg)) {
		resolved = alg;
	}
	if (!resolved) {
		throw unsupported(
			`Cannot sign with a key of kty "${key.kty}"${key.crv ? `, crv "${key.crv}"` : ""}${alg ? `, alg "${String(alg)}"` : ""}.`,
		);
	}
	return resolved;
}

export interface GenerateKeypairOptions {
	/**
	 * The key's algorithm. ML-DSA needs the runtime's Web Crypto API to have it
	 * (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with the
	 * `webcrypto_modern_algorithms` compatibility flag), and a provider that
	 * lists it in its discovery document's `algorithms`.
	 * @default "Ed25519"
	 */
	algorithm?: AgentKeyAlgorithm;
}

/**
 * Generate a host or agent keypair as JWKs, with the public key's JWK
 * thumbprint as `kid` on both halves.
 *
 * @throws {AgentAuthSDKError} `unsupported_algorithm` for an algorithm the SDK
 * does not know, or an ML-DSA one the runtime cannot generate.
 */
export async function generateKeypair(
	options: GenerateKeypairOptions = {},
): Promise<Keypair> {
	const algorithm = options.algorithm ?? "Ed25519";
	let pair: Awaited<ReturnType<typeof generateKeyPair>>;
	if (algorithm === "Ed25519") {
		pair = await generateKeyPair("EdDSA", {
			crv: "Ed25519",
			extractable: true,
		});
	} else if (isMlDsaAlgorithm(algorithm)) {
		try {
			pair = await generateKeyPair(algorithm, { extractable: true });
		} catch (error) {
			throw unsupported(
				`This runtime's Web Crypto API cannot generate "${algorithm}" keys. ML-DSA needs Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the "webcrypto_modern_algorithms" compatibility flag. (${error instanceof Error ? error.message : String(error)})`,
			);
		}
	} else {
		throw unsupported(
			`Unknown key algorithm "${String(algorithm)}". Use "Ed25519", "ML-DSA-44", "ML-DSA-65" or "ML-DSA-87".`,
		);
	}
	const pubJWK = await exportJWK(pair.publicKey);
	const privJWK = await exportJWK(pair.privateKey);
	const kid = await calculateJwkThumbprint(pubJWK, "sha256");
	pubJWK.kid = kid;
	privJWK.kid = kid;
	return {
		publicKey: pubJWK as AgentJWK,
		privateKey: privJWK as AgentJWK,
	};
}

/**
 * JOSE `typ` of a host key proof: a server accepts it only as proof of a host
 * key, never as a host JWT.
 */
export const HOST_KEY_PROOF_TYP = "host-key-proof+jwt";

export interface SignHostKeyProofOptions {
	/** The host key pair whose possession the proof shows. */
	hostKeypair: Keypair;
	/** JWT `aud` claim: the server's issuer URL. */
	audience: string;
	/**
	 * What the proof is bound to: the signed-in user's id for `/host/create`
	 * and `/host/update`, the enrollment token for `/host/enroll`, the current
	 * host key's JWK thumbprint for `/host/rotate-key`.
	 */
	nonce: string;
	/** The endpoint the proof is for (`htu`): it is refused on any other. */
	htu: string;
	/** Expiry in seconds; a server refuses more than 60. @default 60 */
	expiresInSeconds?: number;
}

/**
 * Sign a host key proof: a short-lived JWT, signed by the host key and
 * carrying it in `host_public_key`, that shows a server the caller holds the
 * key before the server registers it. `iss` is the key's JWK thumbprint and
 * `typ` is {@link HOST_KEY_PROOF_TYP}.
 */
export async function signHostKeyProof(
	opts: SignHostKeyProofOptions,
): Promise<string> {
	const alg = resolveAlgorithm(opts.hostKeypair.privateKey);
	const key = await importJWK(opts.hostKeypair.privateKey, alg);
	return new SignJWT({
		host_public_key: opts.hostKeypair.publicKey,
		nonce: opts.nonce,
		htu: requestTarget(opts.htu),
		htm: "POST",
	})
		.setProtectedHeader({ alg, typ: HOST_KEY_PROOF_TYP })
		.setIssuer(
			await calculateJwkThumbprint(opts.hostKeypair.publicKey, "sha256"),
		)
		.setAudience(opts.audience)
		.setIssuedAt()
		.setExpirationTime(`${opts.expiresInSeconds ?? 60}s`)
		.setJti(globalThis.crypto.randomUUID())
		.sign(key);
}

export interface SignHostJWTOptions {
	hostKeypair: Keypair;
	/**
	 * Host identifier used as the JWT `iss` claim (§4.2).
	 * Defaults to the public key's `kid` (JWK thumbprint),
	 * which is the recommended value — it's deterministic, derived from
	 * the key itself, and requires no server-assigned ID.
	 */
	issuer?: string;
	/** @deprecated Use `issuer` instead. */
	subject?: string;
	/** JWT `aud` claim — the server's issuer URL. */
	audience: string;
	/** Agent's public key to embed in the host JWT for registration. */
	agentPublicKey?: AgentJWK;
	/** Host name to include in the JWT. */
	hostName?: string;
	/** Expiry in seconds. @default 60 */
	expiresInSeconds?: number;
	/**
	 * The request the JWT is sent with. A server that requires request
	 * binding (`@entro-auth/agent-auth` 2.3 and later) refuses a JWT made for
	 * another endpoint, method, body or query, so a JWT sent to one party
	 * cannot be replayed to another or with another body.
	 */
	request: BoundRequest;
	/** On a key rotation: the new key's JWK thumbprint. */
	newKeyThumbprint?: string;
	/** The JWT's `jti`. @default a random UUID */
	jti?: string;
}

/** An absolute URL without query or fragment, for `htu`. */
function requestTarget(url: string): string {
	const parsed = new URL(url);
	return `${parsed.origin}${parsed.pathname}`;
}

/**
 * A request a JWT is made for: the absolute URL it is sent to (with its
 * query, if any), its method, and the exact body it sends.
 */
export interface BoundRequest {
	url: string;
	method: string;
	/**
	 * The exact bytes of the body, or the exact string sent (encoded as
	 * UTF-8). Serialize the body once and send the same value. Omit for a
	 * request without a body.
	 */
	body?: string | Uint8Array<ArrayBuffer>;
}

async function sha256Base64url(
	bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
	const digest = new Uint8Array(
		await globalThis.crypto.subtle.digest("SHA-256", bytes),
	);
	let binary = "";
	for (const byte of digest) binary += String.fromCharCode(byte);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

/**
 * The claims that bind a JWT to `request`: `htu` (its URL without query),
 * `htm` (its method), `ath` (the base64url SHA-256 digest of its exact body
 * bytes, of zero bytes when it has none) and `htq` (the digest of its exact
 * query string, without `?`).
 */
async function requestBindingClaims(
	request: BoundRequest,
): Promise<Record<string, string>> {
	const url = new URL(request.url);
	const body =
		typeof request.body === "string"
			? new TextEncoder().encode(request.body)
			: (request.body ?? new Uint8Array());
	return {
		htu: requestTarget(request.url),
		htm: request.method.toUpperCase(),
		ath: await sha256Base64url(body),
		htq: await sha256Base64url(
			new TextEncoder().encode(url.search.replace(/^\?/, "")),
		),
	};
}

/**
 * Sign a host JWT per §5.2.
 * Uses the JWK thumbprint as the `iss` claim by default (§4.2).
 * Includes `host_public_key` and optionally `agent_public_key` for registration.
 */
export async function signHostJWT(opts: SignHostJWTOptions): Promise<string> {
	const alg = resolveAlgorithm(opts.hostKeypair.privateKey);
	const key = await importJWK(opts.hostKeypair.privateKey, alg);
	const kid = opts.hostKeypair.publicKey.kid;
	const hostId =
		opts.issuer ??
		opts.subject ??
		kid ??
		(await calculateJwkThumbprint(opts.hostKeypair.publicKey, "sha256"));

	const claims: Record<string, unknown> = {
		host_public_key: opts.hostKeypair.publicKey,
	};

	if (opts.agentPublicKey) {
		claims.agent_public_key = opts.agentPublicKey;
	}
	if (opts.hostName) {
		claims.host_name = opts.hostName;
	}
	Object.assign(claims, await requestBindingClaims(opts.request));
	if (opts.newKeyThumbprint) {
		claims.new_key_thumbprint = opts.newKeyThumbprint;
	}

	return new SignJWT(claims)
		.setProtectedHeader({ alg, typ: "host+jwt", ...(kid ? { kid } : {}) })
		.setIssuer(hostId)
		.setSubject(hostId)
		.setAudience(opts.audience)
		.setIssuedAt()
		.setExpirationTime(`${opts.expiresInSeconds ?? 60}s`)
		.setJti(opts.jti ?? globalThis.crypto.randomUUID())
		.sign(key);
}

export interface SignAgentJWTOptions {
	agentKeypair: Keypair;
	/** JWT `sub` claim — the agent's ID. */
	agentId: string;
	/** JWT `aud` claim — the server's issuer URL. */
	audience: string;
	/** Restrict this JWT to specific capabilities. */
	capabilities?: string[];
	/**
	 * The request the JWT is sent with (`htu`, `htm`, `ath`, `htq`). A
	 * server that requires request binding refuses a JWT made for another
	 * endpoint, method, body or query.
	 */
	request: BoundRequest;
	/** Expiry in seconds. @default 60 */
	expiresInSeconds?: number;
}

/**
 * Sign an agent JWT per §5.3.
 * Short-lived, one-per-request token bound to the request it is sent with.
 */
export async function signAgentJWT(opts: SignAgentJWTOptions): Promise<string> {
	const alg = resolveAlgorithm(opts.agentKeypair.privateKey);
	const key = await importJWK(opts.agentKeypair.privateKey, alg);
	const kid = opts.agentKeypair.publicKey.kid;

	const claims: Record<string, unknown> = {};
	if (opts.capabilities && opts.capabilities.length > 0) {
		claims.capabilities = opts.capabilities;
	}
	Object.assign(claims, await requestBindingClaims(opts.request));

	return new SignJWT(claims)
		.setProtectedHeader({ alg, typ: "agent+jwt", ...(kid ? { kid } : {}) })
		.setSubject(opts.agentId)
		.setAudience(opts.audience)
		.setIssuedAt()
		.setExpirationTime(`${opts.expiresInSeconds ?? 60}s`)
		.setJti(globalThis.crypto.randomUUID())
		.sign(key);
}
