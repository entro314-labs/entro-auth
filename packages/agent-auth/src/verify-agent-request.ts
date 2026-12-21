import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import type { Auth, EntroAuthOptions } from "entro-auth";
import type { AgentSession } from "./types";

type VerifyRequestEndpoint = (input: {
	headers: Headers;
	request: Request;
	asResponse: false;
}) => Promise<AgentSession | null>;

function isVerifyRequestEndpoint(
	value: unknown,
): value is VerifyRequestEndpoint {
	return typeof value === "function";
}

/**
 * Verify an agent JWT on one of the app's own routes (outside Entro Auth
 * endpoints). Pass the `Request` the route received, before reading its body
 * (or a clone of it): the JWT must be bound to that request.
 *
 * The plugin checks the JWT as on its own endpoints (§5.5), with the request
 * named by these claims, all required:
 *
 * - `htu`: the configured base URL's origin plus this request's path,
 *   without query. The origin is the configured one (with
 *   `baseURL.allowedHosts`, the allowed host the request names), not one the
 *   request can set freely. Behind a proxy that rewrites paths, the path is
 *   the one this app receives.
 * - `htm`: this request's method.
 * - `ath`: the base64url SHA-256 digest of this request's exact body bytes.
 * - `htq`: the base64url SHA-256 digest of this request's exact query string.
 * - `aud`: the configured base URL, or the URL `htu` names.
 *
 * The check runs through a server-only endpoint that the router does not
 * serve, so no HTTP client can choose the method or path a JWT is checked
 * against. The request's body is read from a clone; the app can still read
 * it afterwards.
 *
 * Only an app that runs this Entro Auth instance can use it. A capability
 * `location` served by another service checks the JWT through
 * `/agent/introspect` and compares `htu`, `htm`, `ath` and `htq` with the
 * request it received itself.
 *
 * @returns The agent session, or `null` when the request carries no agent
 * JWT or the plugin refuses it.
 */
export async function verifyAgentRequest<O extends EntroAuthOptions>(
	request: Request,
	auth: Auth<O>,
): Promise<AgentSession | null> {
	if (!request.headers.get("authorization")) return null;

	const api: object = auth.api;
	const endpoint = "agentVerifyRequest" in api ? api.agentVerifyRequest : null;
	if (!isVerifyRequestEndpoint(endpoint)) {
		throw new Error(
			"[agent-auth] verifyAgentRequest needs the agentAuth plugin in this auth instance.",
		);
	}
	try {
		return await endpoint({
			headers: request.headers,
			request,
			asResponse: false,
		});
	} catch (error) {
		// A refused JWT: the documented answer is null, as for no JWT.
		if (isAPIError(error)) return null;
		throw error;
	}
}
