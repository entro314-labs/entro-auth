import type { Auth, EntroAuthOptions } from "entro-auth";

/** The plugin's discovery endpoint as `auth.api` exposes it. */
type AgentConfigurationEndpoint = (input: {
	request: Request;
	headers: Headers;
	asResponse: false;
}) => Promise<unknown>;

function isAgentConfigurationEndpoint(
	value: unknown,
): value is AgentConfigurationEndpoint {
	return typeof value === "function";
}

/** As the discovery endpoint itself: an hour, per the protocol's recommendation. */
const CACHE_CONTROL = "public, max-age=3600";

/**
 * A handler for `/.well-known/agent-configuration` at the origin root, the
 * path agents and the agent directory read. Mount it there in your app: it
 * answers GET with what `auth.api.getAgentConfiguration()` returns for the
 * request it is given (so a dynamic `baseURL` resolves from that request),
 * as JSON with `Cache-Control: public, max-age=3600`; HEAD with the same
 * headers and no body; any other method with `405` and `Allow: GET, HEAD`.
 *
 * With `listInDirectory: false` it adds `X-Robots-Tag:
 * entro-auth-directory: noindex` (after any `X-Robots-Tag` in `headers`),
 * which the agent directory reads as the owner's request not to list the
 * origin (an existing listing is removed at its next check). Agents can
 * still use the document.
 *
 * @example
 * ```ts
 * // app/.well-known/agent-configuration/route.ts (Next.js)
 * import { agentConfigurationHandler } from "@entro-auth/agent-auth";
 * import { auth } from "@/lib/auth";
 *
 * export const GET = agentConfigurationHandler(auth);
 * ```
 */
export function agentConfigurationHandler<O extends EntroAuthOptions>(
	auth: Auth<O>,
	opts?: {
		/** Headers added to every answer. */
		headers?: HeadersInit;
		/**
		 * `false` asks the agent directory not to list this origin.
		 * @default true
		 */
		listInDirectory?: boolean;
	},
): (request: Request) => Promise<Response> {
	return async (request) => {
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response(null, {
				status: 405,
				headers: { allow: "GET, HEAD" },
			});
		}
		const api: object = auth.api;
		const endpoint =
			"getAgentConfiguration" in api ? api.getAgentConfiguration : null;
		if (!isAgentConfigurationEndpoint(endpoint)) {
			throw new Error(
				"[agent-auth] agentConfigurationHandler needs the agentAuth plugin in this auth instance.",
			);
		}
		// HEAD answers as GET would, without the body.
		const document = await endpoint({
			request:
				request.method === "GET"
					? request
					: new Request(request.url, { headers: request.headers }),
			headers: request.headers,
			asResponse: false,
		});
		const headers = new Headers(opts?.headers);
		if (!headers.has("cache-control")) {
			headers.set("cache-control", CACHE_CONTROL);
		}
		headers.set("content-type", "application/json");
		if (opts?.listInDirectory === false) {
			headers.append("x-robots-tag", "entro-auth-directory: noindex");
		}
		return new Response(
			request.method === "HEAD" ? null : JSON.stringify(document),
			{ status: 200, headers },
		);
	};
}
