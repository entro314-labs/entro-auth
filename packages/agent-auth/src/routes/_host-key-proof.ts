import type { GenericEndpointContext } from "@entro-auth/core";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { decodeJwt, decodeProtectedHeader } from "jose";
import { CLOCK_SKEW_TOLERANCE_SEC } from "../constants";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { ResolvedAgentAuthOptions } from "../types";
import { verifyJWT } from "../utils/crypto";
import type { JtiCacheStore } from "../utils/jti-cache";
import type { JwksCacheStore, JwksRequester } from "../utils/jwks-cache";
import { claimSharedJti } from "../utils/replay";
import {
	findHostByKey,
	hostKeyThumbprint,
	validatePublicKey,
	verifyAudience,
} from "./_helpers";
import { checkProofBinding } from "./_request-binding";

/**
 * JOSE `typ` of a host key proof. Every other path refuses it, and it refuses
 * every other JWT, so a proof cannot stand in for a host JWT or the reverse.
 */
const HOST_KEY_PROOF_TYP = "host-key-proof+jwt";

/** A proof is valid for at most this long after it was signed. */
const MAX_PROOF_LIFETIME_SEC = 60;

function invalid(reason: string) {
	return agentError("UNAUTHORIZED", ERR.HOST_KEY_PROOF_INVALID, reason);
}

/**
 * Verifies a host key proof and returns the key it proves. A proof is a JWT
 * signed by the host key it carries in `host_public_key`, with `typ`
 * {@link HOST_KEY_PROOF_TYP}, `iss` the key's JWK thumbprint, `aud` this
 * server, `iat` and `exp` at most 60 seconds apart, a `jti` used once, and
 * `htu` and `htm` naming the endpoint it is sent to, and `nonce` equal to what
 * the request binds it to: the signed-in user's id on `/host/create` and
 * `/host/update`, the enrollment token on `/host/enroll`, the `jti` of the
 * host JWT that authorizes `/host/rotate-key`.
 */
async function verifyHostKeyProof(
	ctx: GenericEndpointContext,
	opts: ResolvedAgentAuthOptions,
	jtiCache: JtiCacheStore | undefined,
	params: { proof: string; nonce: string },
): Promise<Record<string, unknown>> {
	let typ: unknown;
	let claimedKey: unknown;
	try {
		typ = decodeProtectedHeader(params.proof).typ;
		claimedKey = decodeJwt(params.proof).host_public_key;
	} catch {
		throw invalid("The proof is not a JWT.");
	}
	if (typ !== HOST_KEY_PROOF_TYP) {
		throw invalid(`The proof's typ must be "${HOST_KEY_PROOF_TYP}".`);
	}
	if (!isRecord(claimedKey) || typeof claimedKey.kty !== "string") {
		throw invalid("The proof carries no host_public_key.");
	}
	const key = { ...claimedKey, kty: claimedKey.kty };
	await validatePublicKey(key, opts.allowedKeyAlgorithms);

	const payload = await verifyJWT({
		jwt: params.proof,
		publicKey: key,
		maxAge: MAX_PROOF_LIFETIME_SEC,
		allowedAlgorithms: opts.allowedKeyAlgorithms,
	});
	if (!payload) {
		throw invalid("The proof's signature or lifetime is not valid.");
	}
	if (
		typeof payload.iat !== "number" ||
		typeof payload.exp !== "number" ||
		payload.exp - payload.iat > MAX_PROOF_LIFETIME_SEC
	) {
		throw invalid(
			`The proof must carry iat and exp at most ${MAX_PROOF_LIFETIME_SEC} seconds apart.`,
		);
	}
	if (!payload.aud || !verifyAudience(payload.aud, ctx.context.baseURL)) {
		throw invalid("The proof's aud is not this server.");
	}
	const thumbprint = await hostKeyThumbprint(key);
	if (payload.iss !== thumbprint) {
		throw invalid("The proof's iss must be the key's JWK thumbprint.");
	}
	// The proof is for this endpoint: one made for /host/enroll does not
	// work on /host/create.
	checkProofBinding(ctx, payload);
	if (payload.nonce !== params.nonce) {
		throw invalid("The proof's nonce does not match this request.");
	}
	if (typeof payload.jti !== "string" || !payload.jti) {
		throw invalid("The proof carries no jti.");
	}
	// Recorded in storage every instance shares, under the key's thumbprint.
	if (
		!opts.dangerouslySkipJtiCheck &&
		!(await claimSharedJti(
			ctx,
			`host-key-proof:${thumbprint}:${payload.jti}`,
			MAX_PROOF_LIFETIME_SEC + CLOCK_SKEW_TOLERANCE_SEC,
		))
	) {
		throw invalid("The proof was already used.");
	}
	return key;
}

/**
 * The host key a request submits, proven: from its `proof`, or, only when
 * `requireHostKeyProof` is off, a bare `public_key` that no host holds yet.
 * Null when the request submits no key.
 */
export async function submittedHostKey(
	ctx: GenericEndpointContext,
	opts: ResolvedAgentAuthOptions,
	jtiCache: JtiCacheStore | undefined,
	params: {
		proof: string | undefined;
		publicKey: Record<string, unknown> | undefined;
		nonce: string;
		/** Require a proof even when `requireHostKeyProof` is off. */
		always?: boolean;
	},
): Promise<Record<string, unknown> | null> {
	if (params.proof) {
		const proven = await verifyHostKeyProof(ctx, opts, jtiCache, {
			proof: params.proof,
			nonce: params.nonce,
		});
		if (
			params.publicKey &&
			(await hostKeyThumbprint(params.publicKey)) !==
				(await hostKeyThumbprint(proven))
		) {
			throw invalid("public_key is not the key the proof carries.");
		}
		return proven;
	}
	if (!params.publicKey) return null;
	await validatePublicKey(params.publicKey, opts.allowedKeyAlgorithms);
	if (opts.requireHostKeyProof || params.always) {
		throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
	}
	// Compatibility with clients that send no proof: only a key no host holds.
	if (await findHostByKey(ctx.context.adapter, params.publicKey)) {
		throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
	}
	return params.publicKey;
}

/**
 * Refuses a JWKS URL that does not serve `key`: setting a host's JWKS URL takes
 * proof that the caller controls it, a key proof signed by a key it serves.
 */
export async function assertJwksServesKey(
	jwksCache: JwksCacheStore,
	jwksUrl: string,
	key: Record<string, unknown>,
	requester: JwksRequester,
): Promise<void> {
	const thumbprint = await hostKeyThumbprint(key);
	for (const served of (await jwksCache.getKeys(jwksUrl, requester)) ?? []) {
		const servedThumbprint = await hostKeyThumbprint(served).catch(() => null);
		if (servedThumbprint === thumbprint) return;
	}
	throw agentError(
		"BAD_REQUEST",
		ERR.INVALID_REQUEST,
		"The JWKS URL must serve the key the proof is signed with; it could not be fetched or does not include it.",
	);
}
