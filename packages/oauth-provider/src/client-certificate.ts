import type { GenericEndpointContext } from "@entro-auth/core";
import type { Confirmation } from "./types";
import type { Awaitable } from "./types/helpers";
import { tokenError } from "./utils";

/**
 * Returns the RFC 8705 thumbprint of the certificate the client presented on
 * the mutual-TLS connection of this request: the base64url SHA-256 hash of its
 * DER encoding. Returns nothing when the client presented none.
 *
 * This server does not terminate TLS, so only the application knows where the
 * certificate is, such as in a header its proxy sets. Return a value only from
 * a source a client cannot write to: a proxy that forwards the certificate in a
 * header must remove that header from every request it receives.
 */
export type OAuthClientCertificateThumbprint = (
	ctx: GenericEndpointContext,
) => Awaitable<string | null | undefined>;

// 32 bytes in base64url without padding.
const THUMBPRINT = /^[\w-]{43}$/;

/**
 * The client certificate of this request: the one client authentication
 * proved, or else the one the application's function finds. `option` names
 * that function in the log. A thumbprint in another encoding, from either, is
 * the application's mistake and fails the request: an ID-JAG bound to it would
 * match no certificate at another server.
 */
export async function resolveClientCertificate(
	ctx: GenericEndpointContext,
	option: string,
	confirmation: Confirmation | undefined,
	getThumbprint: OAuthClientCertificateThumbprint | undefined,
): Promise<{ "x5t#S256": string } | undefined> {
	const proven =
		confirmation && "x5t#S256" in confirmation
			? confirmation["x5t#S256"]
			: undefined;
	const thumbprint = proven ?? (await getThumbprint?.(ctx));
	if (!thumbprint) return undefined;
	if (!THUMBPRINT.test(thumbprint)) {
		ctx.context.logger.error(
			`${proven === undefined ? option : "A clientAuthentication strategy whose confirmation has x5t#S256"} must return the base64url SHA-256 thumbprint of the certificate, 43 characters without padding`,
		);
		tokenError(
			"INTERNAL_SERVER_ERROR",
			"server_error",
			"the client certificate could not be read",
		);
	}
	return { "x5t#S256": thumbprint };
}
