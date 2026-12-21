/**
 * The asymmetric JWS algorithms an OpsisID ID token may be signed with: those
 * Entro Auth's JWT plugin and `private_key_jwt` sign with. `none` and the
 * symmetric `HS*` algorithms are never among them. ML-DSA verifies only where
 * the runtime's Web Crypto API has it.
 */
export const OPSISID_ID_TOKEN_ALGORITHMS = [
	"RS256",
	"RS384",
	"RS512",
	"PS256",
	"PS384",
	"PS512",
	"ES256",
	"ES384",
	"ES512",
	"EdDSA",
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
] as const;

export type OpsisIDIdTokenAlgorithm =
	(typeof OPSISID_ID_TOKEN_ALGORITHMS)[number];

/** What OpsisID signs with when its discovery document names nothing usable. */
const FALLBACK: OpsisIDIdTokenAlgorithm[] = ["ES256"];

function isAllowed(alg: unknown): alg is OpsisIDIdTokenAlgorithm {
	return OPSISID_ID_TOKEN_ALGORITHMS.some((allowed) => allowed === alg);
}

/**
 * The algorithms an ID token is verified with: the discovery document's
 * `id_token_signing_alg_values_supported` that are in
 * {@link OPSISID_ID_TOKEN_ALGORITHMS}, or `["ES256"]` when it names none of
 * them.
 */
export function idTokenAlgorithms(
	advertised: unknown,
): OpsisIDIdTokenAlgorithm[] {
	const usable = Array.isArray(advertised) ? advertised.filter(isAllowed) : [];
	return usable.length > 0 ? usable : FALLBACK;
}

/**
 * Checks a pinned `algorithms` option, for callers without the type checker:
 * it must name at least one algorithm, all from the allow-list.
 */
export function assertPinnedAlgorithms(pinned: readonly unknown[]) {
	const refused = pinned.filter((alg) => !isAllowed(alg));
	if (pinned.length === 0 || refused.length > 0) {
		throw new TypeError(
			`opsisid: \`algorithms\` must name one or more of ${OPSISID_ID_TOKEN_ALGORITHMS.join(", ")}${refused.length > 0 ? `; got ${refused.map(String).join(", ")}` : ""}`,
		);
	}
}
