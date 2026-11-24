import {
	DEFAULT_TOKEN_COOKIE,
	tokenCookie,
	tokenFromCookies,
	tokenSubject,
	usableToken,
} from "./token";

/** The part of an auth client the store calls: `jwtClient` adds it. */
export interface TokenClient {
	token: () => Promise<{
		data: { token: string } | null;
		error: { status: number } | null;
	}>;
}

export interface TokenStoreOptions {
	/**
	 * The cookie the token is kept in. The same name goes to `sessionToken` on
	 * the server.
	 *
	 * @default "entro-auth.api_token"
	 */
	tokenCookie?: string;
}

export interface TokenStore {
	/** The token to send, or null when nobody is signed in. */
	get: () => Promise<string | null>;
	/** Drops the token. Call it when the person signs in or out, so the next `get` asks again. */
	forget: () => void;
	/** Whose token was kept from an earlier page (its `sub`), or null when none was. */
	keptSubject: () => string | null;
}

/**
 * The browser's session token for calling another API. Needs the `jwt` plugin
 * and `jwtClient`.
 *
 * It asks `/token` once and keeps the answer, in memory and in a cookie, until
 * shortly before it runs out. A page rendered on the server then finds the
 * token in the request (`sessionToken`) and signs none. Once the server has
 * said that nobody is signed in, it stops asking until `forget` is called.
 *
 * @example
 * ```ts
 * export const tokens = tokenStore(authClient);
 *
 * const token = await tokens.get();
 * ```
 */
export function tokenStore(
	client: TokenClient,
	options: TokenStoreOptions = {},
): TokenStore {
	const cookieName = options.tokenCookie ?? DEFAULT_TOKEN_COOKIE;
	// `null` once the server said nobody is signed in.
	let held: string | null | undefined;
	let asking: Promise<string | null> | undefined;

	const kept = () => tokenFromCookies(document.cookie, cookieName, Date.now());
	const keep = (token: string | null) => {
		held = token;
		document.cookie = tokenCookie(
			token,
			cookieName,
			Date.now(),
			location.protocol === "https:",
		);
	};
	const ask = async () => {
		const { data, error } = await client.token();
		if (error || !data) {
			if (error?.status !== 401) {
				throw new Error(
					`The session token could not be fetched (HTTP ${error?.status ?? "without an answer"})`,
				);
			}
			keep(null);
			return null;
		}
		if (!usableToken(data.token, Date.now())) {
			throw new Error("The auth server answered a session token that is spent");
		}
		keep(data.token);
		return data.token;
	};

	return {
		get: async () => {
			if (held === null) return null;
			held ??= kept() ?? undefined;
			if (held && usableToken(held, Date.now())) return held;
			asking ??= ask().finally(() => {
				asking = undefined;
			});
			return asking;
		},
		forget: () => {
			keep(null);
			held = undefined;
		},
		keptSubject: () => {
			const token = kept();
			return token === null ? null : tokenSubject(token);
		},
	};
}
