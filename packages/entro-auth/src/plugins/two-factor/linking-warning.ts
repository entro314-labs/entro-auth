import type { AuthContext } from "@entro314labs/entro-auth-core";

/**
 * Warns at start-up about a configuration that leaves an account with
 * two-factor on no way to add a provider.
 *
 * Where a provider sign-in is held to the second step, a provider that is not
 * linked to such an account yet is refused (`PROVIDER_NOT_LINKED`), and
 * linking it from the account is the only way to add one. With
 * `/link-social` in `disabledPaths` that way is closed too.
 */
export function warnWhenLinkingIsClosed(
	ctx: AuthContext,
	gatedSignInPaths: ReadonlySet<string>,
): void {
	if (ctx.socialProviders.length === 0) return;
	if (!gatedSignInPaths.has("/callback/:id")) return;
	if (!ctx.options.disabledPaths?.includes("/link-social")) return;
	ctx.logger.warn(
		'Two-factor holds provider sign-ins to the second step, and "/link-social" is in `disabledPaths`. An account with two-factor on can then never add a provider: one that is not linked yet is refused at sign-in (PROVIDER_NOT_LINKED), and linking it from the account is the only other way. Take "/link-social" out of `disabledPaths`.',
	);
}
