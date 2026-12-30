/**
 * The asymmetric JWS algorithms Entro Auth verifies a provider's ID token
 * with: those its JWT plugin and `private_key_jwt` sign with, `Ed25519`, and
 * ML-DSA. `none` and the symmetric `HS*` algorithms are never among them.
 * ML-DSA verifies only where the runtime's Web Crypto API has it.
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
	// RFC 9864's fully-specified name for EdDSA over Ed25519; Ed448 is left out, as jose cannot verify it.
	"Ed25519",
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
	// Widened, so that a value of any type can be looked for in the list.
	return (ASYMMETRIC_SIGNING_ALGORITHMS as readonly unknown[]).includes(alg);
}

/**
 * The algorithms to verify an ID token with: those a discovery document's
 * `id_token_signing_alg_values_supported` names that are in
 * {@link ASYMMETRIC_SIGNING_ALGORITHMS}, in its order and without repeats, or
 * `fallback` when it names none of them (or is not a list).
 *
 * @param advertised - The discovery document's `id_token_signing_alg_values_supported`.
 * @param fallback - Defaults to the whole allow-list.
 */
export function idTokenAlgorithmsFromDiscovery(
	advertised: unknown,
	fallback: readonly AsymmetricSigningAlgorithm[] = ASYMMETRIC_SIGNING_ALGORITHMS,
): AsymmetricSigningAlgorithm[] {
	const usable = Array.isArray(advertised)
		? [...new Set(advertised.filter(isAsymmetricSigningAlgorithm))]
		: [];
	return usable.length > 0 ? usable : [...fallback];
}
