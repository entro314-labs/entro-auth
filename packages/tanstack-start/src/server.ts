import { getRequest } from "@tanstack/react-start/server";
import { isAPIError } from "entro-auth/api";
import { getSessionCookie } from "entro-auth/cookies";
import { DEFAULT_TOKEN_COOKIE, tokenFromCookies } from "./token";

/**
 * Runs work with an auth instance. With one instance for the whole server it
 * is `(run) => run(auth)`; on Cloudflare Workers it is what `perRequest` from
 * `@entro-auth/cloudflare` returns.
 */
export type WithAuth<Auth> = <T>(run: (auth: Auth) => Promise<T>) => Promise<T>;

/**
 * The handlers of the auth route, for every method the auth server answers:
 * `GET` and `POST`, and the `PUT`, `PATCH` and `DELETE` that SCIM changes and
 * removes with.
 *
 * @example
 * ```ts title="src/routes/api/auth/$.ts"
 * import { authHandlers } from "@entro-auth/tanstack-start/server";
 * import { createFileRoute } from "@tanstack/react-router";
 * import { withAuth } from "#/server/auth";
 *
 * export const Route = createFileRoute("/api/auth/$")({
 *   server: { handlers: authHandlers(withAuth) },
 * });
 * ```
 */
export function authHandlers(
	withAuth: WithAuth<{ handler: (request: Request) => Promise<Response> }>,
) {
	const handle = ({ request }: { request: Request }) =>
		withAuth((auth) => auth.handler(request));
	return {
		GET: handle,
		POST: handle,
		PUT: handle,
		PATCH: handle,
		DELETE: handle,
	};
}

export interface SessionTokenOptions {
	/**
	 * The cookie the browser keeps the token in. The same name goes to
	 * `tokenStore` on the client.
	 *
	 * @default "entro-auth.api_token"
	 */
	tokenCookie?: string;
	/** `advanced.cookiePrefix` of the auth server, when it is not the default. */
	cookiePrefix?: string;
}

/** One token per request: a page makes several API calls while it renders. */
const signed = new WeakMap<Request, Promise<string | null>>();

/**
 * The session token of whoever sent the request being rendered, for calling
 * another API as them; null for a visitor who is not signed in. Needs the
 * `jwt` plugin.
 *
 * - A request without a session cookie is answered without calling
 *   `withAuth`, so pages for visitors and crawlers do not depend on the
 *   database.
 * - A request that brings a token the browser kept (`tokenStore`) gets that
 *   token back as it is. It is not verified here: the API that receives it
 *   does that.
 * - Otherwise a token is signed, once per request.
 *
 * @example
 * ```ts
 * const serverToken = sessionToken(withAuth);
 *
 * export const getSessionToken = createIsomorphicFn()
 *   .server(() => serverToken())
 *   .client(() => tokens.get());
 * ```
 */
export function sessionToken(
	withAuth: WithAuth<{
		api: {
			getToken: (input: { headers: Headers }) => Promise<{ token: string }>;
		};
	}>,
	options: SessionTokenOptions = {},
): () => Promise<string | null> {
	const cookieName = options.tokenCookie ?? DEFAULT_TOKEN_COOKIE;
	const sign = (headers: Headers) =>
		withAuth(async (auth) => {
			try {
				const { token } = await auth.api.getToken({ headers });
				return token;
			} catch (error) {
				// A cookie of a session that has ended: the visitor is anonymous.
				if (isAPIError(error) && error.statusCode === 401) return null;
				throw error;
			}
		});
	return async () => {
		const request = getRequest();
		if (!getSessionCookie(request, { cookiePrefix: options.cookiePrefix })) {
			return null;
		}
		const kept = tokenFromCookies(
			request.headers.get("cookie"),
			cookieName,
			Date.now(),
		);
		if (kept) return kept;
		let token = signed.get(request);
		if (!token) {
			token = sign(request.headers);
			signed.set(request, token);
		}
		return token;
	};
}
