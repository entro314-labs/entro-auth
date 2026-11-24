import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { PACKAGE_VERSION } from "./version";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		cloudflare: {
			creator: typeof cloudflare;
		};
	}
}

/** The header Cloudflare puts the visitor's address in. It overwrites what a client sends. */
const CLIENT_ADDRESS_HEADER = "cf-connecting-ip";

/**
 * Settings for an auth server that runs behind Cloudflare.
 *
 * It reads the visitor's address from `cf-connecting-ip`. Without an address
 * the rate limit cannot tell visitors apart and counts them all together, so
 * a few wrong passwords by one person lock everybody out, and sessions are
 * stored without an address. An app that sets
 * `advanced.ipAddress.ipAddressHeaders` itself keeps its own.
 *
 * Use it only where Cloudflare is in front: anywhere else a client can send
 * the header itself and choose the address it is counted under.
 *
 * @example
 * ```ts
 * entroAuth({
 *   plugins: [cloudflare()],
 * });
 * ```
 */
export const cloudflare = () =>
	({
		id: "cloudflare",
		version: PACKAGE_VERSION,
		init(context) {
			if (context.options.advanced?.ipAddress?.ipAddressHeaders) return;
			return {
				options: {
					advanced: {
						ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
					},
				},
			};
		},
	}) satisfies EntroAuthPlugin;
