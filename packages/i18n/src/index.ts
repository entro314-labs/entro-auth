import type {
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro314labs/entro-auth-core";
import { tryGetCurrentAuthEndpointContext } from "@entro314labs/entro-auth-core/context";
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
 * How each configured plugin resolves a locale, by the options object the
 * plugin exposes. `currentLocale` finds the running instance's through it.
 */
const resolvers = new WeakMap<
	object,
	(headers: Headers | undefined, ctx: GenericEndpointContext) => Promise<string>
>();

/**
 * The locale the i18n plugin resolves for the request being handled, by the
 * same strategies it translates errors with. Call it from any callback the
 * library runs during a request (`sendVerificationOTP`, `sendResetPassword`,
 * `sendInvitationEmail`, a database hook) to write the mail in the language
 * the page was in, without working it out a second time.
 *
 * @example
 * ```ts
 * emailOTP({
 *   async sendVerificationOTP({ email, otp }) {
 *     await sendCode(email, otp, await currentLocale());
 *   },
 * })
 * ```
 *
 * @throws outside a request, and when the instance has no i18n plugin.
 */
export async function currentLocale(): Promise<string> {
	const ctx = tryGetCurrentAuthEndpointContext();
	if (!ctx) {
		throw new Error(
			"currentLocale() was called outside a request. Call it from a callback the library runs while it handles one.",
		);
	}
	const plugin = ctx.context.getPlugin("i18n");
	const resolve = plugin ? resolvers.get(plugin.options) : undefined;
	if (!resolve) {
		throw new Error(
			"currentLocale() needs the i18n plugin in this instance's plugins.",
		);
	}
	// The stored context is the endpoint's own, typed loosely where it is kept.
	const endpoint = ctx as GenericEndpointContext;
	return resolve(endpoint.headers, endpoint);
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

	/**
	 * The locale a request asks for. `ctx` is the endpoint's context, which
	 * the `session` and `callback` strategies read; a request refused before
	 * any endpoint has none, and those two are passed over for it.
	 */
	async function detectLocale(
		headers: Headers | undefined,
		ctx?: GenericEndpointContext,
	): Promise<Locales[number]> {
		for (const strategy of opts.detection) {
			let locale: Locales[number] | null = null;

			switch (strategy) {
				case "header": {
					const acceptLang = headers?.get("Accept-Language") ?? null;
					const preferred = parseAcceptLanguage(acceptLang);
					for (const tag of preferred) {
						locale = matchLocale(tag, availableLocales);
						if (locale) break;
					}
					break;
				}

				case "cookie": {
					const cookieHeader = headers?.get("Cookie");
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
					if (ctx?.context.session?.user) {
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
					if (ctx && opts.getLocale) {
						locale = matchLocale(await opts.getLocale(ctx), availableLocales);
					}
					break;
				}
			}

			if (locale) return locale;
		}

		return opts.defaultLocale;
	}

	resolvers.set(opts, detectLocale);

	/** The requests an endpoint's hooks saw, whose answers are translated there. */
	const dispatched = new WeakSet<Request>();

	return {
		id: "i18n",
		version: PACKAGE_VERSION,
		/**
		 * A request refused before it reaches an endpoint (by the origin check,
		 * by the rate limiter) is answered where no hook runs. Its error is
		 * translated here, from the request's headers and cookies alone.
		 */
		async onResponse(response, _ctx, request) {
			if (
				response.status < 400 ||
				dispatched.has(request) ||
				!response.headers.get("content-type")?.includes("application/json")
			) {
				return;
			}
			const body: unknown = await response
				.clone()
				.json()
				.catch(() => null);
			if (!body || typeof body !== "object" || !("code" in body)) return;
			const { code } = body;
			if (typeof code !== "string") return;
			const locale = await detectLocale(request.headers);
			const translation = opts.translations[locale]?.[code];
			if (!translation) return;
			const headers = new Headers(response.headers);
			headers.delete("content-length");
			return {
				response: new Response(
					JSON.stringify({
						...body,
						message: translation,
						originalMessage: "message" in body ? body.message : undefined,
					}),
					{ status: response.status, statusText: response.statusText, headers },
				),
			};
		},
		hooks: {
			after: [
				// Also for a request a before hook refused, so that such an error
				// is translated as one from the endpoint is.
				alsoOnRefusal({
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						// Its answer is settled here, with every strategy to go on.
						if (ctx.request) dispatched.add(ctx.request);
						const returned = ctx.context.returned;

						if (!isAPIError(returned)) {
							return;
						}

						const errorCode = (returned.body as Record<string, unknown>)?.code;
						if (typeof errorCode !== "string") {
							return;
						}

						const locale = await detectLocale(ctx.headers, ctx);

						const translation = opts.translations[locale]?.[errorCode];

						if (!translation) {
							return;
						}

						// The rest of the body goes with it: a refusal can carry more
						// than its words, such as what it is about.
						throw new APIError(returned.status, {
							...(returned.body as Record<string, unknown>),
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
