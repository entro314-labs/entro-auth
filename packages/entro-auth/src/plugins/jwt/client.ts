import type {
	ClientFetchOption,
	ClientStore,
	EntroAuthClientOptions,
	EntroAuthClientPlugin,
} from "@entro-auth/core";
import { base64Url } from "@entro-auth/core/utils/base64";
import type { EntroFetch } from "@entro-auth/fetch";
import type { JSONWebKeySet } from "jose";
import { onSet } from "nanostores";
import { PACKAGE_VERSION } from "../../version";
import type { jwt } from "./index";

interface JwtClientOptions {
	jwks?: {
		/**
		 * The path of the endpoint exposing the JWKS.
		 * Must match the server configuration.
		 *
		 * @default /jwks
		 */
		jwksPath?: string;
	};
	/**
	 * How long before a token runs out `getJwt` asks for the next one, in
	 * seconds, so that a request never leaves with a token about to expire.
	 *
	 * @default 30
	 */
	renewBefore?: number;
}

/**
 * When a token runs out, in milliseconds, read from its own `exp` claim. A
 * token that names no time is treated as already run out, so it is never kept.
 */
function expiryOf(token: string): number {
	try {
		const payload: unknown = JSON.parse(
			new TextDecoder().decode(base64Url.decode(token.split(".")[1] ?? "")),
		);
		if (typeof payload === "object" && payload !== null && "exp" in payload) {
			return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
		}
	} catch {
		// Not a token this client can read: do not keep it.
	}
	return 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

/** Who a session value names: its user and its session, or `null` for none. */
function sessionKey(data: unknown): string | null {
	if (!isRecord(data)) return null;
	const user = isRecord(data.user) ? data.user.id : undefined;
	const session = isRecord(data.session) ? data.session.id : undefined;
	return `${String(user)} ${String(session)}`;
}

export const jwtClient = (options?: JwtClientOptions) => {
	const jwksPath = options?.jwks?.jwksPath ?? "/jwks";
	const renewBefore = (options?.renewBefore ?? 30) * 1000;

	// What `getJwt` keeps: one token, and the one request that is fetching the
	// next. Both belong to this client alone.
	let kept: { token: string; expiresAt: number } | null = null;
	let pending: Promise<string | null> | null = null;
	// Raised by `forget`. A request that was already on its way when the
	// account changed must not put its answer back.
	let generation = 0;
	const forget = () => {
		kept = null;
		pending = null;
		generation += 1;
	};

	function actions($fetch: EntroFetch) {
		return {
			jwks: async (
				fetchOptions?: ClientFetchOption<any, any, any, JSONWebKeySet>,
			) => {
				return await $fetch<JSONWebKeySet>(jwksPath, {
					method: "GET",
					...fetchOptions,
				});
			},
			/**
			 * The token to send an API, or `null` when nobody is signed in.
			 *
			 * It is asked for from the session at `/token` and kept until shortly
			 * before it runs out (`renewBefore`), so a page that fires many
			 * requests asks once; calls made together share one request. It
			 * throws when the server cannot be reached or answers with an error
			 * other than "not signed in": that is not the same as being signed
			 * out, and a caller must not treat it as such.
			 *
			 * `fetchOptions` go with the request to `/token`, for a client that
			 * carries its session itself (a header instead of a cookie).
			 */
			getJwt: async (
				fetchOptions?: ClientFetchOption<any, any, any, { token: string }>,
			): Promise<string | null> => {
				if (kept && kept.expiresAt - renewBefore > Date.now()) {
					return kept.token;
				}
				if (pending) return pending;

				const asked = generation;
				const request = (async () => {
					const { data, error } = await $fetch<{ token: string }>("/token", {
						...fetchOptions,
						method: "GET",
						throw: false,
					});
					if (error) {
						if (error.status === 401) {
							if (asked === generation) kept = null;
							return null;
						}
						throw new Error(
							error.message ||
								`The token could not be issued (HTTP ${error.status})`,
						);
					}
					if (asked === generation) {
						kept = { token: data.token, expiresAt: expiryOf(data.token) };
					}
					return data.token;
				})();
				pending = request;
				try {
					return await request;
				} finally {
					if (pending === request) pending = null;
				}
			},
			/**
			 * Drops the token `getJwt` keeps. The client does this itself after
			 * every request of its own that changes something; call it when the
			 * API refuses the token, or the session ended some other way.
			 */
			forgetJwt: () => {
				forget();
			},
		};
	}

	return {
		id: "entro-auth-client",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof jwt>,
		pathMethods: {
			[jwksPath]: "GET",
		},
		fetchPlugins: [
			{
				id: "jwt-token-cache",
				name: "jwt-token-cache",
				hooks: {
					// Anything this client changes on the server may change who is
					// signed in (sign-in, sign-out, a revoked session, a deleted
					// account), and the kept token names the account it was issued
					// for. It is dropped rather than worked out case by case.
					onSuccess(context) {
						if ((context.request.method ?? "GET").toUpperCase() !== "GET") {
							forget();
						}
					},
				},
			},
		],
		getActions: (
			$fetch: EntroFetch,
			$store: ClientStore,
			_options: EntroAuthClientOptions | undefined,
		) => {
			// A sign-in or sign-out in another tab reaches this one only as a new
			// session, with no request of this client's to drop the token on.
			// `onSet` watches the session without mounting it, so a page that
			// never reads the session still asks for none.
			const session = $store.atoms.session;
			if (session) {
				let known: string | null | undefined;
				onSet(session, ({ newValue }) => {
					const value: unknown = newValue;
					if (!isRecord(value) || value.isPending) return;
					const who = sessionKey(value.data);
					if (known !== undefined && known !== who) forget();
					known = who;
				});
			}
			return actions($fetch);
		},
	} satisfies EntroAuthClientPlugin;
};

export type * from "./types";
