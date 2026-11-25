import type {
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro314labs/entro-auth-core";
import {
	alsoOnRefusal,
	APIError,
	createAuthMiddleware,
	isAPIError,
} from "@entro314labs/entro-auth/api";
import { parseCookies } from "@entro314labs/entro-auth/cookies";
import type { I18nOptions, LocaleDetectionStrategy } from "./types";
import { PACKAGE_VERSION } from "./version";

export * as locales from "./locales";
export type {
	I18nOptions,
	LocaleDetectionStrategy,
	TranslationDictionary,
} from "./types";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		i18n: {
			creator: typeof i18n;
		};
	}
}

/**
 * Parse Accept-Language header and return locales sorted by quality
 */
function parseAcceptLanguage(header: string | null): string[] {
	if (!header) return [];
	return header
		.split(",")
		.map((part) => {
			const [localeStr, quality = "q=1"] = part.trim().split(";");
			const q = Number.parseFloat(quality.replace("q=", ""));
			const locale = localeStr?.trim() ?? "";
			return { locale, q };
		})
		.filter((item) => item.locale.length > 0)
		.sort((a, b) => b.q - a.q)
		.map((item) => item.locale);
}

/**
 * The available locale for a language tag: the tag itself when there is a
 * dictionary for it, or failing that its language (`el-GR` or `el_GR` → `el`).
 */
function matchLocale(
	tag: string | null | undefined,
	available: readonly string[],
): string | null {
	if (!tag) return null;
	if (available.includes(tag)) return tag;
	const language = tag.split(/[-_]/)[0] ?? "";
	return available.includes(language) ? language : null;
}

/**
 * i18n plugin for Entro Auth
 *
 * Translates error messages based on detected locale.
 *
 * @example
 * ```ts
 * import { entroAuth } from "@entro314labs/entro-auth";
 * import { i18n } from "@entro314labs/entro-auth-i18n";
 *
 * export const auth = entroAuth({
 *   plugins: [
 *     i18n({
 *       translations: {
 *         en: { USER_NOT_FOUND: "User not found" },
 *         fr: { USER_NOT_FOUND: "Utilisateur non trouvé" },
 *       },
 *       detection: ["header", "cookie"],
 *     }),
 *   ],
 * });
 * ```
 */
export const i18n = <Locales extends string[]>(
	options: I18nOptions<Locales>,
) => {
	const availableLocales = Object.keys(options.translations);

	let defaultLocale: Locales[number];
	if (
		options.defaultLocale &&
		availableLocales.includes(options.defaultLocale)
	) {
		defaultLocale = options.defaultLocale;
	} else if (availableLocales.length > 0) {
		defaultLocale = "en" as Locales[number];
	} else {
		throw new Error(
			"i18n plugin: translations object is empty. At least one locale must be provided.",
		);
	}

	const opts = {
		defaultLocale,
		detection: ["header"] as LocaleDetectionStrategy[],
		localeCookie: "locale",
		userLocaleField: "locale",
		...options,
	};

	async function detectLocale(
		ctx: GenericEndpointContext,
	): Promise<Locales[number]> {
		for (const strategy of opts.detection) {
			let locale: Locales[number] | null = null;

			switch (strategy) {
				case "header": {
					const acceptLang = ctx.headers?.get("Accept-Language") ?? null;
					const preferred = parseAcceptLanguage(acceptLang);
					for (const tag of preferred) {
						locale = matchLocale(tag, availableLocales);
						if (locale) break;
					}
					break;
				}

				case "cookie": {
					const cookieHeader = ctx.headers?.get("Cookie");
					if (cookieHeader) {
						const cookies = parseCookies(cookieHeader);
						locale = matchLocale(
							cookies.get(opts.localeCookie),
							availableLocales,
						);
					}
					break;
				}

				case "session": {
					if (ctx.context.session?.user) {
						const userLocale = (
							ctx.context.session.user as Record<string, unknown>
						)[opts.userLocaleField];
						if (typeof userLocale === "string") {
							locale = matchLocale(userLocale, availableLocales);
						}
					}
					break;
				}

				case "callback": {
					if (opts.getLocale) {
						locale = matchLocale(await opts.getLocale(ctx), availableLocales);
					}
					break;
				}
			}

			if (locale) return locale;
		}

		return opts.defaultLocale;
	}

	return {
		id: "i18n",
		version: PACKAGE_VERSION,
		hooks: {
			after: [
				// Also for a request a before hook refused, so that such an error
				// is translated as one from the endpoint is.
				alsoOnRefusal({
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						const returned = ctx.context.returned;

						if (!isAPIError(returned)) {
							return;
						}

						const errorCode = (returned.body as Record<string, unknown>)?.code;
						if (typeof errorCode !== "string") {
							return;
						}

						const locale = await detectLocale(ctx);

						const translation = opts.translations[locale]?.[errorCode];

						if (!translation) {
							return;
						}

						throw new APIError(returned.status, {
							code: errorCode,
							message: translation,
							originalMessage: returned.message,
						});
					}),
				}),
			],
		},

		options: opts,
	} satisfies EntroAuthPlugin;
};

export type * from "./types";
