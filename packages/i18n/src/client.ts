import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import type { i18n } from ".";
import { PACKAGE_VERSION } from "./version";

export interface I18nClientOptions {
	/**
	 * The language the page is in: a tag such as `"el"` or `"fr-CA"`, or a
	 * function that returns the current one. It goes with every request as
	 * `Accept-Language`, which the server plugin's `"header"` strategy reads,
	 * so errors and mail follow the page where they would otherwise follow the
	 * browser's own setting. A function that returns nothing leaves the
	 * browser's header as it is.
	 */
	locale?: string | (() => string | null | undefined) | undefined;
}

/**
 * i18n client plugin for Entro Auth
 *
 * Carries the server plugin's types, and with `locale` tells the server which
 * language the page is in.
 *
 * @example
 * ```ts
 * import { createAuthClient } from "@entro314labs/entro-auth/client";
 * import { i18nClient } from "@entro314labs/entro-auth-i18n/client";
 *
 * export const client = createAuthClient({
 *   plugins: [i18nClient({ locale: () => document.documentElement.lang })],
 * });
 * ```
 */
export const i18nClient = (options?: I18nClientOptions) => {
	const locale = options?.locale;
	return {
		id: "i18n",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof i18n>,
		fetchPlugins:
			locale === undefined
				? []
				: [
						{
							id: "i18n-locale",
							name: "i18n-locale",
							hooks: {
								onRequest(context) {
									const tag = typeof locale === "function" ? locale() : locale;
									if (!tag) return context;
									const headers = new Headers(context.headers);
									headers.set("accept-language", tag);
									return { ...context, headers };
								},
							},
						},
					],
	} satisfies EntroAuthClientPlugin;
};
