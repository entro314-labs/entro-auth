import { defineI18n } from "fumadocs-core/i18n";

/**
 * The site's languages. English is the default and keeps unprefixed URLs (`/docs/...`, `/pricing`);
 * every other language lives under its code (`/el/docs/...`, `/pl/pricing`).
 *
 * The routes are files, not a middleware rewrite: the English pages are `app/(en)/...` and the others
 * `app/[lang]/...`, so every page of every language is prerendered at the URL it is served from.
 * Docs translations are sibling files (`page.el.mdx`, `meta.el.json`), read by the docs loader.
 */
export const i18n = defineI18n({
	defaultLanguage: "en",
	languages: ["en", "el", "pl"],
	hideLocale: "default-locale",
	parser: "dot",
});

export type Lang = (typeof i18n.languages)[number];

/** The languages served under a path prefix, in switcher order. */
export const prefixedLanguages = i18n.languages.filter(
	(lang): lang is Exclude<Lang, "en"> => lang !== i18n.defaultLanguage,
);

/** Each language's own name and its BCP 47 tag, for the switcher, `<html lang>` and hreflang. */
export const languageInfo = {
	en: { name: "English", tag: "en" },
	el: { name: "Ελληνικά", tag: "el" },
	pl: { name: "Polski", tag: "pl" },
} as const satisfies Record<Lang, { name: string; tag: string }>;

/** The production origin, for canonical and hreflang URLs. */
export const siteOrigin = "https://entroauth.com";

/** Whether a string is one of the site's language codes. */
export function isLang(value: string | undefined): value is Lang {
	return (
		value !== undefined &&
		(i18n.languages as readonly unknown[]).includes(value)
	);
}

/**
 * The language of a route: English when the route has no `lang` segment.
 * Throws on an unknown code; the `[lang]` routes only prerender known ones.
 */
export function resolveLang(value: string | undefined): Lang {
	if (value === undefined) return i18n.defaultLanguage;
	if (!isLang(value)) throw new Error(`Unknown language "${value}"`);
	return value;
}

/** Paths that exist once for every language and are never prefixed. */
const sharedPrefixes = [
	"/api/",
	"/_next/",
	"/llms.txt",
	"/llms.mdx",
	"/search-index",
	"/sitemap.xml",
	"/robots.txt",
	"/favicon",
	// Redirects to the hosted Infrastructure dashboard (next.config.js), so it has no language.
	"/dashboard",
];

function isLocalizablePath(path: string): boolean {
	if (!path.startsWith("/") || path.startsWith("//")) return false;
	if (sharedPrefixes.some((prefix) => path.startsWith(prefix))) return false;
	// Files (`/logo.svg`, `/docs/x.md` is handled by its own route) keep their path.
	const lastSegment = path.slice(path.lastIndexOf("/") + 1);
	return !lastSegment.includes(".") || lastSegment.endsWith(".md");
}

/**
 * Split a pathname into its language and the path without the language prefix.
 *
 * `/el/docs/introduction` -> { lang: "el", path: "/docs/introduction" }
 * `/pl` -> { lang: "pl", path: "/" }
 * `/docs` -> { lang: "en", path: "/docs" }
 */
export function splitLangPath(pathname: string): { lang: Lang; path: string } {
	const [, head = ""] = pathname.split("/");
	if (head !== i18n.defaultLanguage && isLang(head)) {
		const rest = pathname.slice(head.length + 1);
		return { lang: head, path: rest === "" ? "/" : rest };
	}
	return { lang: i18n.defaultLanguage, path: pathname || "/" };
}

/** Add a language prefix to an unprefixed path (`/pricing` -> `/el/pricing`); English is unchanged. */
export function localizePath(path: string, lang: Lang): string {
	if (lang === i18n.defaultLanguage || !isLocalizablePath(path)) return path;
	if (splitLangPath(path).lang !== i18n.defaultLanguage) return path;
	return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

/**
 * Keep an internal link in the given language. Anchors, external URLs, API routes, files and links that
 * already name a language pass through, so authors can still link across languages on purpose.
 */
export function localizeHref<T extends string | undefined>(
	href: T,
	lang: Lang,
): T {
	if (!href || lang === i18n.defaultLanguage) return href;
	const match = /^([^?#]*)(.*)$/.exec(href);
	const path = match?.[1] ?? "";
	const rest = match?.[2] ?? "";
	if (!path) return href;
	const localized = localizePath(path, lang);
	return (localized === path ? href : `${localized}${rest}`) as T;
}

/**
 * The same page in another language: the language switcher's target. Every page exists in every
 * language (untranslated docs pages fall back to English content), so the path itself carries over.
 */
export function switchLanguagePath(pathname: string, target: Lang): string {
	return localizePath(splitLangPath(pathname).path, target);
}

/**
 * Whether a docs page is shown in English inside another language: the loader falls back to the English
 * file when `page.<lang>.mdx` does not exist. `filePath` is the page's content path (`page.path`).
 */
export function isFallbackPage(filePath: string, lang: Lang): boolean {
	if (lang === i18n.defaultLanguage) return false;
	return !new RegExp(`\\.${lang}\\.mdx?$`).test(filePath);
}

/** The `params` of a page or layout that is served in every language: `lang` is absent on English routes. */
export interface LangParams {
	lang?: string;
}

/**
 * Canonical and hreflang URLs of a page, absolute on the production origin. `path` is the page's path without a
 * language prefix; `available` lists the languages the page is really written in (a docs page shown in English
 * under another language's URL names English only, and its canonical is the English page).
 */
export function getAlternates(
	path: string,
	lang: Lang,
	available: readonly Lang[] = i18n.languages,
): { canonical: string; languages: Record<string, string> } {
	const url = (target: Lang) => `${siteOrigin}${localizePath(path, target)}`;
	const languages: Record<string, string> = {};
	for (const target of i18n.languages) {
		if (available.includes(target))
			languages[languageInfo[target].tag] = url(target);
	}
	languages["x-default"] = url(i18n.defaultLanguage);
	const canonicalLang = available.includes(lang) ? lang : i18n.defaultLanguage;
	return { canonical: url(canonicalLang), languages };
}
