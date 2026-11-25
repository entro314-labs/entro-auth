import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
// oxlint-disable-next-line no-unused-vars -- named by a {@link} below
import type { TwoFactorClaim } from "./claim";

/**
 * Whether the passkey plugin offers its passkeys as a second factor
 * (`passkey({ secondFactor: true })`). The two plugins meet through the plugin
 * id and the `passkey` model, so neither imports the other.
 */
export function passkeySecondFactorEnabled(ctx: GenericEndpointContext) {
	const options: { secondFactor?: boolean } | undefined =
		ctx.context.getPlugin("passkey")?.options;
	return options?.secondFactor === true;
}

/**
 * Deletes a passkey of an account, where the passkey plugin is installed. For
 * a removal that was announced in the account's claim and not seen through.
 */
export async function removePasskey(
	ctx: GenericEndpointContext,
	userId: string,
	passkeyId: string,
) {
	if (!ctx.context.getPlugin("passkey")) return;
	await ctx.context.adapter.deleteMany({
		model: "passkey",
		where: [
			{ field: "id", value: passkeyId },
			{ field: "userId", value: userId },
		],
	});
}

/**
 * Whether the user has a passkey to take the second step with.
 *
 * @param removing - A passkey whose removal the account's claim announces
 * ({@link TwoFactorClaim.removing}). It may be gone at any moment, so it does
 * not count.
 */
export async function hasPasskey(
	ctx: GenericEndpointContext,
	userId: string,
	removing?: string | null,
) {
	const passkeys = await ctx.context.adapter.count({
		model: "passkey",
		where: [
			{ field: "userId", value: userId },
			...(removing
				? [{ field: "id", operator: "ne" as const, value: removing }]
				: []),
		],
	});
	return passkeys > 0;
}
