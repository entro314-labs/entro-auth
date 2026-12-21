import type { GenericEndpointContext } from "entro-auth";

type SecretConfig =
	| string
	| { keys: Map<number, string>; legacySecret?: string | undefined };

/**
 * The oldest secret Entro Auth holds: `secret` alone; with `secrets`, the legacy `secret` when
 * one is set, else the entry with the lowest version. Rotating in a new secret leaves it as it
 * was, which `ctx.context.secret` (the newest) does not.
 */
export function oldestSecret(config: SecretConfig, current: string): string {
	if (typeof config === "string") return config;
	if (config.legacySecret) return config.legacySecret;
	let version: number | undefined;
	for (const candidate of config.keys.keys())
		if (version === undefined || candidate < version) version = candidate;
	return (
		(version === undefined ? undefined : config.keys.get(version)) ?? current
	);
}

/**
 * The key persistent NameIDs and SessionIndex values are derived from. A service provider knows
 * each user by their persistent NameID, so the key must outlive a rotation of Entro Auth's
 * secret: `identifierSecret` when set, else the oldest secret.
 */
export function identifierSecret(
	ctx: GenericEndpointContext,
	configured: string | undefined,
): string {
	if (configured !== undefined) return configured;
	return oldestSecret(
		(ctx.context as unknown as { secretConfig: SecretConfig }).secretConfig,
		ctx.context.secret,
	);
}
