import { createAuthEndpoint } from "@entro-auth/core/api";
import type { AgentSession } from "../types";

/** The path of {@link verifyRequest}; the before hook keys on it. */
export const VERIFY_REQUEST_PATH = "/agent/verify-request";

/**
 * Server-only: the agent session for a request an app received on one of its
 * own routes, called by `verifyAgentRequest` through `auth.api` with that
 * `Request`. The before hook checks the agent JWT against it: `htu` against
 * the configured base URL's origin plus the request's path, `htm` its method,
 * `ath` and `htq` its body and query. The router does not serve this
 * endpoint, so no HTTP client can name the request a JWT is checked against;
 * `/agent/session` over HTTP stays bound to its own URL.
 */
export function verifyRequest() {
	return createAuthEndpoint(
		VERIFY_REQUEST_PATH,
		{
			// The app's route may take any method; `htm` is checked against it.
			method: "*",
			requireHeaders: true,
			requireRequest: true,
			disableBody: true,
			metadata: { SERVER_ONLY: true },
		},
		async (ctx) => {
			const agentSession = (ctx.context as { agentSession?: AgentSession })
				.agentSession;
			return ctx.json(agentSession ?? null);
		},
	);
}
