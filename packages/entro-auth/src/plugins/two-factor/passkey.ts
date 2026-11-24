import type { GenericEndpointContext } from "@entro-auth/core";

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

/** Whether the user has a passkey to take the second step with. */
export async function hasPasskey(ctx: GenericEndpointContext, userId: string) {
	const passkeys = await ctx.context.adapter.count({
		model: "passkey",
		where: [{ field: "userId", value: userId }],
	});
	return passkeys > 0;
}
