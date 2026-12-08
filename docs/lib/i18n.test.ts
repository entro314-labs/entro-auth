import { describe, expect, it } from "vitest";
import {
	getAlternates,
	isFallbackPage,
	localizeHref,
	localizePath,
	resolveLang,
	splitLangPath,
	switchLanguagePath,
} from "./i18n";

describe("language paths", () => {
	it("splits a pathname into its language and the unprefixed path", () => {
		expect(splitLangPath("/el/docs/introduction")).toEqual({
			lang: "el",
			path: "/docs/introduction",
		});
		expect(splitLangPath("/pl")).toEqual({ lang: "pl", path: "/" });
		expect(splitLangPath("/docs")).toEqual({ lang: "en", path: "/docs" });
		expect(splitLangPath("/")).toEqual({ lang: "en", path: "/" });
		// English is never a prefix, and a segment that only starts with a code is not one.
		expect(splitLangPath("/en/pricing")).toEqual({
			lang: "en",
			path: "/en/pricing",
		});
		expect(splitLangPath("/elements")).toEqual({
			lang: "en",
			path: "/elements",
		});
	});

	it("prefixes paths for every language but English", () => {
		expect(localizePath("/pricing", "en")).toBe("/pricing");
		expect(localizePath("/pricing", "el")).toBe("/el/pricing");
		expect(localizePath("/", "pl")).toBe("/pl");
		expect(localizePath("/docs/plugins/2fa", "pl")).toBe(
			"/pl/docs/plugins/2fa",
		);
		// Already in a language.
		expect(localizePath("/el/pricing", "pl")).toBe("/el/pricing");
	});

	it("leaves routes that exist once for every language alone", () => {
		for (const path of [
			"/api/og",
			"/llms.txt",
			"/llms.mdx/introduction",
			"/search-index.json",
			"/sitemap.xml",
			"/favicon/icon.svg",
			"/blog/rss.xml",
			"/_next/static/x.js",
			"/dashboard",
		]) {
			expect(localizePath(path, "el")).toBe(path);
		}
		// The Markdown copy of a docs page has a language.
		expect(localizePath("/docs/introduction.md", "el")).toBe(
			"/el/docs/introduction.md",
		);
	});

	it("keeps links in the page's language", () => {
		expect(localizeHref("/docs/installation#usage", "el")).toBe(
			"/el/docs/installation#usage",
		);
		expect(localizeHref("/docs?tab=a", "pl")).toBe("/pl/docs?tab=a");
		expect(localizeHref("#usage", "el")).toBe("#usage");
		expect(localizeHref("https://github.com/x", "el")).toBe(
			"https://github.com/x",
		);
		expect(localizeHref("//cdn.example.com/x", "el")).toBe(
			"//cdn.example.com/x",
		);
		expect(localizeHref("mailto:team@example.com", "el")).toBe(
			"mailto:team@example.com",
		);
		expect(localizeHref(undefined, "el")).toBeUndefined();
		expect(localizeHref("/docs/installation", "en")).toBe("/docs/installation");
	});

	it("resolves route languages", () => {
		expect(resolveLang(undefined)).toBe("en");
		expect(resolveLang("pl")).toBe("pl");
		expect(() => resolveLang("de")).toThrow();
	});
});

describe("language switcher", () => {
	it("keeps the current page when switching language", () => {
		expect(switchLanguagePath("/docs/plugins/2fa", "el")).toBe(
			"/el/docs/plugins/2fa",
		);
		expect(switchLanguagePath("/el/docs/plugins/2fa", "pl")).toBe(
			"/pl/docs/plugins/2fa",
		);
		expect(switchLanguagePath("/pl/pricing", "en")).toBe("/pricing");
		expect(switchLanguagePath("/el", "en")).toBe("/");
		expect(switchLanguagePath("/", "pl")).toBe("/pl");
		expect(switchLanguagePath("/el/pricing", "el")).toBe("/el/pricing");
	});
});

describe("untranslated docs pages", () => {
	it("tells a translated file from the English fallback", () => {
		expect(isFallbackPage("introduction.el.mdx", "el")).toBe(false);
		expect(isFallbackPage("introduction.mdx", "el")).toBe(true);
		// A Polish page is not a Greek translation.
		expect(isFallbackPage("plugins/2fa.pl.mdx", "el")).toBe(true);
		expect(isFallbackPage("plugins/2fa.mdx", "en")).toBe(false);
	});

	it("points a fallback page's canonical and hreflang at English", () => {
		const fallback = getAlternates("/docs/plugins/2fa", "pl", ["en"]);
		expect(fallback.canonical).toBe(
			"https://auth.entro314.com/docs/plugins/2fa",
		);
		expect(fallback.languages).toEqual({
			en: "https://auth.entro314.com/docs/plugins/2fa",
			"x-default": "https://auth.entro314.com/docs/plugins/2fa",
		});

		const translated = getAlternates("/docs/introduction", "el", ["en", "el"]);
		expect(translated.canonical).toBe(
			"https://auth.entro314.com/el/docs/introduction",
		);
		expect(Object.keys(translated.languages)).toEqual([
			"en",
			"el",
			"x-default",
		]);
	});

	it("lists every language for site pages", () => {
		expect(getAlternates("/", "pl")).toEqual({
			canonical: "https://auth.entro314.com/pl",
			languages: {
				en: "https://auth.entro314.com/",
				el: "https://auth.entro314.com/el",
				pl: "https://auth.entro314.com/pl",
				"x-default": "https://auth.entro314.com/",
			},
		});
	});
});
