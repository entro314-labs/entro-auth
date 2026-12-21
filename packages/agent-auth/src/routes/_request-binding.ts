import type { GenericEndpointContext } from "@entro-auth/core";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";

/** An absolute URL without query or fragment, and without a trailing slash. */
function normalizeHtu(value: string): string | null {
	try {
		const url = new URL(value);
		return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
	} catch {
		return null;
	}
}

/**
 * The `htu` a JWT for this request must carry: the configured base URL plus
 * the endpoint's path, never the URL the request arrived at (whose host a
 * caller chooses).
 */
export function expectedHtu(ctx: GenericEndpointContext): string {
	return `${ctx.context.baseURL.replace(/\/+$/, "")}${ctx.path}`;
}

/**
 * Checks that a JWT is bound to this request: `htu` names this endpoint (the
 * configured base URL plus its path) and `htm` its HTTP method. A JWT without
 * either is accepted only when `required` is false (clients released before
 * these claims, such as `@entro-auth/agent` 2.2.0, send none).
 */
export function checkRequestBinding(
	ctx: GenericEndpointContext,
	claims: Record<string, unknown>,
	params: { method: string; required: boolean },
): void {
	if (claims.htu === undefined && claims.htm === undefined) {
		if (!params.required) return;
		throw agentError(
			"UNAUTHORIZED",
			ERR.REQUEST_BINDING_MISMATCH,
			`This endpoint needs a JWT bound to it: htu ${expectedHtu(ctx)} and htm ${params.method}. Upgrade @entro-auth/agent.`,
		);
	}
	const htu = typeof claims.htu === "string" ? normalizeHtu(claims.htu) : null;
	if (!htu || htu !== normalizeHtu(expectedHtu(ctx))) {
		throw agentError(
			"UNAUTHORIZED",
			ERR.REQUEST_BINDING_MISMATCH,
			"The JWT's htu does not name this endpoint.",
		);
	}
	if (
		typeof claims.htm !== "string" ||
		claims.htm.toUpperCase() !== params.method.toUpperCase()
	) {
		throw agentError(
			"UNAUTHORIZED",
			ERR.REQUEST_BINDING_MISMATCH,
			"The JWT's htm does not match the request method.",
		);
	}
}
