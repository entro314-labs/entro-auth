type SecretConfig =
	| string
	| { keys: Map<number, string>; legacySecret?: string | undefined };

/**
 * The oldest secret Entro Auth holds: `secret` alone; with `secrets`, the legacy `secret` when
 * one is set, else the entry with the lowest version. Rotating in a new secret leaves it as it
 * was, which `ctx.context.secret` (the newest) does not.
 * @internal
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
 *
 * Takes an endpoint context, or anything with the auth context (`{ context: await auth.$context }`),
 * so an application can derive the same values outside a request, with `persistentNameId`.
 *
 * @param ctx - An endpoint context, or `{ context }` with Entro Auth's auth context.
 * @param configured - The plugin's `identifierSecret` option, if set.
 */
export function identifierSecret(
	ctx: { context: { secret: string; secretConfig: string | SecretConfig } },
	configured: string | undefined,
): string {
	if (configured !== undefined) return configured;
	return oldestSecret(ctx.context.secretConfig, ctx.context.secret);
}
