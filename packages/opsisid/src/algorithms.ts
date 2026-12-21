import type { AsymmetricSigningAlgorithm } from "@entro-auth/core/oauth2";
import {
	ASYMMETRIC_SIGNING_ALGORITHMS,
	idTokenAlgorithmsFromDiscovery,
	isAsymmetricSigningAlgorithm,
} from "@entro-auth/core/oauth2";

/**
 * The asymmetric JWS algorithms an OpsisID ID token may be signed with:
 * Entro Auth's shared allow-list, `ASYMMETRIC_SIGNING_ALGORITHMS` from
 * `@entro-auth/core/oauth2`. `none` and the symmetric `HS*` algorithms are
 * never among them. ML-DSA verifies only where the runtime's Web Crypto API
 * has it.
 */
export const OPSISID_ID_TOKEN_ALGORITHMS = ASYMMETRIC_SIGNING_ALGORITHMS;

export type OpsisIDIdTokenAlgorithm = AsymmetricSigningAlgorithm;

/** What OpsisID signs with when its discovery document names nothing usable. */
const FALLBACK: OpsisIDIdTokenAlgorithm[] = ["ES256"];

/**
 * The algorithms an ID token is verified with: the discovery document's
 * `id_token_signing_alg_values_supported` that are in
 * {@link OPSISID_ID_TOKEN_ALGORITHMS}, or `["ES256"]` when it names none of
 * them.
 */
export function idTokenAlgorithms(
	advertised: unknown,
): OpsisIDIdTokenAlgorithm[] {
	return idTokenAlgorithmsFromDiscovery(advertised, FALLBACK);
}

/**
 * Checks a pinned `algorithms` option, for callers without the type checker:
 * it must name at least one algorithm, all from the allow-list.
 */
export function assertPinnedAlgorithms(pinned: readonly unknown[]) {
	const refused = pinned.filter((alg) => !isAsymmetricSigningAlgorithm(alg));
	if (pinned.length === 0 || refused.length > 0) {
		throw new TypeError(
			`opsisid: \`algorithms\` must name one or more of ${OPSISID_ID_TOKEN_ALGORITHMS.join(", ")}${refused.length > 0 ? `; got ${refused.map(String).join(", ")}` : ""}`,
		);
	}
}
