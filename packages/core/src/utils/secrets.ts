import type { SecretConfig } from "../types/secret";

/**
 * The secrets a signed value may have been signed with: the current one first,
 * then the other configured versions, then the legacy `secret`. New values are
 * signed with the first only.
 *
 * @internal
 */
export function getVerificationSecrets(
	secret: string | SecretConfig,
): [current: string, ...earlier: string[]] {
	if (typeof secret === "string") return [secret];
	const current = secret.keys.get(secret.currentVersion);
	if (!current) {
		throw new Error(
			`Secret version ${secret.currentVersion} not found in keys`,
		);
	}
	const earlier = new Set(secret.keys.values());
	if (secret.legacySecret) earlier.add(secret.legacySecret);
	earlier.delete(current);
	return [current, ...earlier];
}

/**
 * Checks a signed value against each configured secret, the current one first,
 * so that a value signed before a rotation is accepted for as long as the
 * secret that signed it stays configured.
 *
 * `verify` returns what it verified, `false` when this secret did not sign the
 * value, or `null` when no secret can have (the value is missing or
 * malformed), which ends the search. It has to compare in constant time. What
 * it throws is passed on, so a value that a secret did sign can still be
 * refused for another reason, such as having expired.
 *
 * @returns What was verified, and whether the current secret signed it;
 * `null` when no configured secret did.
 *
 * @internal
 */
export async function verifyWithSecrets<T>(
	secret: string | SecretConfig,
	verify: (secret: string) => Promise<T | false | null>,
): Promise<{ value: T; current: boolean } | null> {
	const secrets = getVerificationSecrets(secret);
	for (const candidate of secrets) {
		const value = await verify(candidate);
		if (value === null) return null;
		if (value !== false) return { value, current: candidate === secrets[0] };
	}
	return null;
}
