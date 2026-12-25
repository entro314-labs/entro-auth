import { defineRequestState } from "@entro-auth/core/context";

interface SessionCookieState {
	/**
	 * The token of the request's own session, when all the response does with
	 * the session cookie is set it again: to refresh it, or to sign it with the
	 * current secret.
	 */
	reissued?: string | undefined;
	/**
	 * Set when a bearer token stands for the session and no cookie does. The
	 * token signed with the current secret is put in `renewed`.
	 */
	bearer?: { renewed?: string | undefined } | undefined;
}

const { get } = defineRequestState<SessionCookieState>(() => ({}));

/** Outside a request there is nothing to keep, or to read. */
export const getSessionCookieState = (): Promise<SessionCookieState> =>
	get().catch(() => ({}));

/**
 * Whether the response sets the session cookie of `token` only to refresh the
 * session the request came with or to sign it again: nobody signed in, and the
 * endpoint did not change the session.
 *
 * @internal Shared by Entro Auth's own packages; not a supported public API.
 */
export async function isSessionCookieReissued(token: string): Promise<boolean> {
	return (await getSessionCookieState()).reissued === token;
}
