import type { GenericEndpointContext } from "@entro-auth/core";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import { sha256Base64url } from "../utils/crypto";

/**
 * The 401 a JWT without request binding gets. Clients released before these
 * claims, such as `@entro-auth/agent` 2.2.0, send none and cannot use this
 * server.
 */
const UNBOUND_JWT_MESSAGE =
	"This server requires every host and agent JWT to name the request it is sent with: htu (the endpoint URL), htm (the method), ath (a SHA-256 digest of the body bytes) and htq (a SHA-256 digest of the query string). JWTs from @entro-auth/agent 2.2.0 and earlier carry none. Upgrade @entro-auth/agent and @entro-auth/agent-cli to 2.3.0 or later.";

function mismatch(message: string) {
	return agentError("UNAUTHORIZED", ERR.REQUEST_BINDING_MISMATCH, message);
}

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
 * The `htu` a JWT for this endpoint must carry: the configured base URL plus
 * the endpoint's path, never the URL the request arrived at (whose host a
 * caller chooses).
 */
function endpointHtu(ctx: GenericEndpointContext): string {
	return `${ctx.context.baseURL.replace(/\/+$/, "")}${ctx.path}`;
}

/**
 * The `htu` a JWT checked for an app's own route must carry: the configured
 * base URL's origin plus the path of the request the app received.
 */
export function appRouteHtu(ctx: GenericEndpointContext, request: Request) {
	return `${new URL(ctx.context.baseURL).origin}${new URL(request.url).pathname}`;
}

/**
 * Refuses a JWT that carries no `htu`, with the message that tells the
 * developer to upgrade the client. It reads an unverified claim and so
 * decides only which error a request gets; {@link checkRequestBinding} does
 * the check that counts.
 */
export function refuseUnboundJwt(claims: Record<string, unknown>): void {
	if (claims.htu === undefined) {
		throw mismatch(UNBOUND_JWT_MESSAGE);
	}
}

function checkTarget(
	claims: Record<string, unknown>,
	expectedHtu: string,
	method: string,
): void {
	refuseUnboundJwt(claims);
	const htu = typeof claims.htu === "string" ? normalizeHtu(claims.htu) : null;
	if (!htu || htu !== normalizeHtu(expectedHtu)) {
		throw mismatch("The JWT's htu does not name this endpoint.");
	}
	if (
		typeof claims.htm !== "string" ||
		claims.htm.toUpperCase() !== method.toUpperCase()
	) {
		throw mismatch("The JWT's htm does not match the request method.");
	}
}

/**
 * Checks that a host key proof names this endpoint: `htu` (the configured
 * base URL plus its path) and `htm` POST. A proof travels inside the body,
 * so it cannot carry a digest of that body; the host JWT that comes with it
 * on `/host/rotate-key` does.
 */
export function checkProofBinding(
	ctx: GenericEndpointContext,
	claims: Record<string, unknown>,
): void {
	checkTarget(claims, endpointHtu(ctx), "POST");
}

/**
 * Checks that a host or agent JWT was made for the request it came with:
 *
 * - `htu`: the configured base URL plus the endpoint's path, without query
 *   (for an app's own route checked through `verifyAgentRequest`, the base
 *   URL's origin plus that request's path; see {@link appRouteHtu});
 * - `htm`: the request's method;
 * - `ath`: the base64url SHA-256 digest of the exact body bytes received
 *   (of zero bytes when there is no body);
 * - `htq`: the base64url SHA-256 digest of the exact query string received,
 *   without the leading `?` (of the empty string when there is none).
 *
 * All four are required on every request, so a JWT logged on its way to one
 * endpoint cannot be sent to another, or with another body or query. The
 * digests are computed from the raw request the server received: the
 * endpoint must set `cloneRequest: true` so the router parses a copy and
 * leaves the original body unread.
 */
export async function checkRequestBinding(
	ctx: GenericEndpointContext,
	claims: Record<string, unknown>,
	params: { htu?: string } = {},
): Promise<void> {
	const request = ctx.request;
	if (!request) {
		throw mismatch(
			"A JWT is checked against the request it came with: pass the incoming Request to this endpoint.",
		);
	}
	checkTarget(claims, params.htu ?? endpointHtu(ctx), request.method);
	if (request.bodyUsed) {
		// An endpoint without `cloneRequest: true`: a programming error here,
		// not something a client can cause.
		throw agentError(
			"INTERNAL_SERVER_ERROR",
			ERR.INTERNAL_ERROR,
			"The request body was read before its digest was checked.",
		);
	}
	const body = new Uint8Array(await request.clone().arrayBuffer());
	if (claims.ath !== (await sha256Base64url(body))) {
		throw mismatch("The JWT's ath does not match the request body.");
	}
	const query = new URL(request.url).search.replace(/^\?/, "");
	if (claims.htq !== (await sha256Base64url(new TextEncoder().encode(query)))) {
		throw mismatch("The JWT's htq does not match the request's query string.");
	}
}
