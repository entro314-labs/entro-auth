/**
 * The asymmetric JWS algorithms Entro Auth verifies a provider's ID token
 * with: those its JWT plugin and `private_key_jwt` sign with, and ML-DSA.
 * `none` and the symmetric `HS*` algorithms are never among them. ML-DSA
 * verifies only where the runtime's Web Crypto API has it.
 */
export const ASYMMETRIC_SIGNING_ALGORITHMS = [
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

export type AsymmetricSigningAlgorithm =
	(typeof ASYMMETRIC_SIGNING_ALGORITHMS)[number];

/** Whether `alg` is in {@link ASYMMETRIC_SIGNING_ALGORITHMS}. */
export function isAsymmetricSigningAlgorithm(
	alg: unknown,
): alg is AsymmetricSigningAlgorithm {
	return ASYMMETRIC_SIGNING_ALGORITHMS.some((allowed) => allowed === alg);
}

/**
 * The algorithms to verify an ID token with: those a discovery document's
 * `id_token_signing_alg_values_supported` names that are in
 * {@link ASYMMETRIC_SIGNING_ALGORITHMS}, or `fallback` when it names none of
 * them (or is not a list).
 *
 * @param advertised - The discovery document's `id_token_signing_alg_values_supported`.
 * @param fallback - Defaults to the whole allow-list.
 */
export function idTokenAlgorithmsFromDiscovery(
	advertised: unknown,
	fallback: readonly AsymmetricSigningAlgorithm[] = ASYMMETRIC_SIGNING_ALGORITHMS,
): AsymmetricSigningAlgorithm[] {
	const usable = Array.isArray(advertised)
		? advertised.filter(isAsymmetricSigningAlgorithm)
		: [];
	return usable.length > 0 ? usable : [...fallback];
}
