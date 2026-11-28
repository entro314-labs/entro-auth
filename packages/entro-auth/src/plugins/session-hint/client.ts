import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import { parseCookies } from "../../cookies/cookie-utils";
import { PACKAGE_VERSION } from "../../version";

export interface SessionHintClientOptions {
	/**
	 * Name of the hint cookie, as the server plugin was given it.
	 * @default "entro-auth.session_hint"
	 */
	cookieName?: string | undefined;
}

/**
 * Reads the hint the `sessionHint` server plugin keeps beside the session
 * cookie.
 */
export const sessionHintClient = (options?: SessionHintClientOptions) => {
	const cookieName = options?.cookieName ?? "entro-auth.session_hint";

	return {
		id: "session-hint-client",
		version: PACKAGE_VERSION,
		getActions() {
			return {
				/**
				 * Whether this browser was handed a session and has not been told
				 * it ended. `false` means asking for the session would answer
				 * nobody; `true` means it is worth asking, not that somebody is
				 * signed in. Always `false` where there is no document (on the
				 * server).
				 */
				hasSessionHint: (): boolean => {
					if (typeof document === "undefined") {
						return false;
					}
					return parseCookies(document.cookie).get(cookieName) === "1";
				},
			};
		},
	} satisfies EntroAuthClientPlugin;
};
