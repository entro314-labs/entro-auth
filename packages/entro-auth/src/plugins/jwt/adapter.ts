import type {
	EntroAuthOptions,
	GenericEndpointContext,
} from "@entro-auth/core";
import { getCurrentAdapter } from "@entro-auth/core/context";
import type { DBAdapter } from "@entro-auth/core/db/adapter";
import type { JWK } from "jose";
import { generateKeyPair } from "jose";
import type { JWSAlgorithms, Jwk, JwtOptions } from "./types";

/**
 * The classical algorithm: new keys use it on a runtime without ML-DSA, and
 * stored keys saved before the `alg` column existed were generated with it.
 */
export const CLASSICAL_JWK_ALG = "EdDSA";

/**
 * The post-quantum algorithm new keys use by default where the runtime's Web
 * Crypto API has ML-DSA.
 */
const POST_QUANTUM_JWK_ALG = "ML-DSA-65";

let runtimeHasMlDsa: boolean | undefined;

/**
 * Finds out once per process whether this runtime's Web Crypto API can
 * generate ML-DSA keys. The plugin awaits it in `init`, so the default
 * algorithm is known before the first request.
 */
export async function probeMlDsa() {
	if (runtimeHasMlDsa === undefined) {
		// A runtime without ML-DSA rejects the key generation; that rejection is
		// the answer, and `init` warns when it moves the default to EdDSA.
		runtimeHasMlDsa = await generateKeyPair(POST_QUANTUM_JWK_ALG).then(
			() => true,
			() => false,
		);
	}
	return runtimeHasMlDsa;
}

/** Whether the probe found ML-DSA. `false` until `probeMlDsa` has run. */
export function runtimeSupportsMlDsa() {
	return runtimeHasMlDsa === true;
}

/**
 * Algorithm for new keys and for tokens signed without a pinned algorithm:
 * `jwks.keyPairConfig.alg` when set, otherwise ML-DSA-65 where the runtime has
 * it and EdDSA where it does not.
 */
export function getDefaultKeyAlg(options?: JwtOptions | undefined) {
	return (
		options?.jwks?.keyPairConfig?.alg ??
		(runtimeHasMlDsa ? POST_QUANTUM_JWK_ALG : CLASSICAL_JWK_ALG)
	);
}

/**
 * Algorithm of a stored key whose `alg` column is empty. Such keys predate
 * the column and were generated with `keyPairConfig.alg`, or with EdDSA when
 * it was unset, whatever the default for new keys is now.
 */
function getStoredKeyAlg(options?: JwtOptions | undefined) {
	return options?.jwks?.keyPairConfig?.alg ?? CLASSICAL_JWK_ALG;
}

const ALG_BY_CURVE: Record<string, JWSAlgorithms> = {
	Ed25519: "EdDSA",
	"P-256": "ES256",
	"P-384": "ES384",
	"P-521": "ES512",
};

/**
 * Algorithm a stored key signs with. Rows saved before the `alg` column carry
 * it in the key itself, except RSA keys, which fit both RS256 and PS256: they
 * follow {@link getStoredKeyAlg} when it is one of those, and RS256 otherwise.
 */
export function getKeyAlg(key: Jwk, options?: JwtOptions | undefined) {
	if (key.alg) return key.alg;
	const jwk: JWK = JSON.parse(key.publicKey);
	if (
		jwk.kty === "AKP" &&
		(jwk.alg === "ML-DSA-44" ||
			jwk.alg === "ML-DSA-65" ||
			jwk.alg === "ML-DSA-87")
	) {
		return jwk.alg;
	}
	const curveAlg = jwk.crv ? ALG_BY_CURVE[jwk.crv] : undefined;
	if (curveAlg) return curveAlg;
	const storedAlg = getStoredKeyAlg(options);
	if (jwk.kty === "RSA" && storedAlg !== "RS256" && storedAlg !== "PS256") {
		return "RS256";
	}
	return storedAlg;
}

/**
 * Every algorithm tokens may be signed with, for discovery metadata. With the
 * default algorithm, EdDSA stays listed beside ML-DSA-65: a key generated
 * before the default changed keeps signing until it rotates, and a process
 * on a runtime without ML-DSA signs with EdDSA.
 */
export function getSigningAlgorithms(options?: JwtOptions | undefined) {
	const primary = getDefaultKeyAlg(options);
	const defaulted = !options?.jwks?.keyPairConfig?.alg;
	return Array.from(
		new Set([
			primary,
			...(defaulted && primary !== CLASSICAL_JWK_ALG
				? [CLASSICAL_JWK_ALG]
				: []),
			...(options?.jwks?.keyPairConfigs?.map((config) => config.alg) ?? []),
		]),
	);
}

/**
 * The most keys read at a time. Keys are read newest first, so the live key
 * and those still in their grace period are always among them; a plain
 * `findMany` would stop at `defaultFindManyLimit` rows in no particular order
 * and could miss the newest key of a deployment that rotates.
 */
const MAX_KEYS_READ = 1000;

export const getJwksAdapter = (
	baseAdapter: DBAdapter<EntroAuthOptions>,
	options?: JwtOptions,
) => {
	const readKeys = async () =>
		(await getCurrentAdapter(baseAdapter)).findMany<Jwk>({
			model: "jwks",
			sortBy: { field: "createdAt", direction: "desc" },
			limit: MAX_KEYS_READ,
		});
	return {
		getAllKeys: async (ctx: GenericEndpointContext) => {
			if (options?.adapter?.getJwks) {
				return await options.adapter.getJwks(ctx);
			}
			return await readKeys();
		},
		getLatestKey: async (ctx: GenericEndpointContext) => {
			// Filter expired keys BEFORE picking the latest. Otherwise an
			// expired-but-newer key can shadow a still-valid older one, and
			// callers see "no key" when there's actually a usable candidate.
			const now = new Date();
			const isLive = (k: Jwk) => !k.expiresAt || k.expiresAt > now;
			if (options?.adapter?.getJwks) {
				const keys = await options.adapter.getJwks(ctx);
				return keys
					?.filter(isLive)
					.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
			}
			const keys = await readKeys();
			return keys
				?.filter(isLive)
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
		},
		/**
		 * Look up a key by its `id` (matches the JWS `kid` header). Returns
		 * `undefined` when no key with that id exists.
		 *
		 * When `options.adapter.getJwks` is configured (custom keyring),
		 * filters in-memory after fetching the full set — the custom adapter
		 * isn't required to implement an id index.
		 */
		getKeyById: async (ctx: GenericEndpointContext, id: string) => {
			if (options?.adapter?.getJwks) {
				const keys = await options.adapter.getJwks(ctx);
				return keys?.find((k) => k.id === id);
			}
			const adapter = await getCurrentAdapter(baseAdapter);
			return (
				(await adapter.findOne<Jwk>({
					model: "jwks",
					where: [{ field: "id", value: id }],
				})) ?? undefined
			);
		},
		/**
		 * Find the most recent key matching a specific algorithm. Used when
		 * a caller (e.g. an OAuth audience) specifies `signingAlgorithm` but
		 * not a specific `kid`. Returns `undefined` if no key with the alg
		 * exists — callers decide whether to mint one or reject.
		 *
		 * Legacy rows persisted before the `alg` column existed have
		 * `alg: null`. Per `schema.ts`, those rows are treated as the
		 * configured default alg ({@link getDefaultKeyAlg}),
		 * so deployments that have only legacy rows can still satisfy an
		 * audience-pinned `signingAlgorithm` matching the default.
		 *
		 * Expired keys are filtered out here — see `getLatestKey` for
		 * rationale.
		 */
		getLatestKeyByAlg: async (
			ctx: GenericEndpointContext,
			alg: NonNullable<Jwk["alg"]>,
		) => {
			const candidates = options?.adapter?.getJwks
				? await options.adapter.getJwks(ctx)
				: await readKeys();
			if (!candidates) return undefined;
			const now = new Date();
			return candidates
				.filter((k) => getKeyAlg(k, options) === alg)
				.filter((k) => !k.expiresAt || k.expiresAt > now)
				.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
		},
		createJwk: async (ctx: GenericEndpointContext, webKey: Omit<Jwk, "id">) => {
			if (options?.adapter?.createJwk) {
				return await options.adapter.createJwk(webKey, ctx);
			}
			const adapter = await getCurrentAdapter(baseAdapter);
			const jwk = await adapter.create<Omit<Jwk, "id">, Jwk>({
				model: "jwks",
				data: {
					...webKey,
					createdAt: new Date(),
				},
			});

			return jwk;
		},
		/**
		 * Stamps `expiresAt` on a built-in key that had no expiry when it was
		 * created. Guarded on `expiresAt === null` so concurrent signers only
		 * retire the key once.
		 */
		retireKey: async (id: string, at: Date) => {
			const adapter = await getCurrentAdapter(baseAdapter);
			// A guarded single-row write: a key another signer retired first is
			// left as it is.
			await adapter.incrementOne<Jwk>({
				model: "jwks",
				where: [
					{ field: "id", value: id },
					{ field: "expiresAt", operator: "eq", value: null },
				],
				increment: {},
				set: {
					expiresAt: at,
				},
			});
		},
	};
};
