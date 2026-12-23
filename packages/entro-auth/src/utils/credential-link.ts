import type { AuthContext } from "@entro-auth/core";
import { env } from "@entro-auth/core/env";
import { APIError } from "@entro-auth/core/error";
import { isLoopbackHost } from "@entro-auth/core/utils/host";

/**
 * Refuses to build a link that carries a credential (a password reset, an
 * email verification, a magic link) on a base URL that was only read from the
 * request.
 *
 * Without a configured `baseURL` or `baseURL.allowedHosts`, the base URL is
 * whatever host the request named. Whoever sends the request chooses that
 * host, so the link in the email would lead to a site of their choosing and
 * hand it the token. In production such a link is not sent; a loopback host
 * keeps working for local setups.
 */
export function assertCredentialLinkAuthority(ctx: AuthContext): void {
	if (
		ctx.baseURLSource === "inferred" &&
		env.NODE_ENV === "production" &&
		(!ctx.baseURL || !isLoopbackHost(new URL(ctx.baseURL).hostname))
	) {
		const message =
			"Configure baseURL or allowedHosts to send credential links in production.";
		ctx.logger.error(message);
		throw APIError.fromStatus("INTERNAL_SERVER_ERROR", { message });
	}
}
