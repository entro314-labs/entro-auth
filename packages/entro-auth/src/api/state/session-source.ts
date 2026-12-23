import { defineRequestState } from "@entro-auth/core/context";

/**
 * Tokens of the request's sessions that a plugin made without a row in the
 * session store, such as the one an API key stands for on each request.
 */
const { get: getTokensOutsideStore } = defineRequestState<Set<string>>(
	() => new Set(),
);

/**
 * Marks the request's session with this token as made without a row in the
 * session store. No cookie is written for such a session.
 *
 * @internal Shared by Entro Auth's own packages; not a supported public API.
 */
export async function markSessionOutsideStore(token: string): Promise<void> {
	const tokens = await getTokensOutsideStore();
	tokens.add(token);
}

/**
 * Whether `markSessionOutsideStore` marked the request's session with this
 * token. Outside a request nothing is marked.
 *
 * @internal Shared by Entro Auth's own packages; not a supported public API.
 */
export async function isSessionOutsideStore(token: string): Promise<boolean> {
	const tokens = await getTokensOutsideStore().catch(() => null);
	return tokens?.has(token) ?? false;
}
