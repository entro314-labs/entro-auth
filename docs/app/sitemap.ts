import type { MetadataRoute } from "next";
import {
	getAlternates,
	i18n,
	isFallbackPage,
	siteOrigin,
	splitLangPath,
} from "@/lib/i18n";
import { blogs, legal, source } from "@/lib/source";

/** Site pages that exist in every language, with how often they change and their weight. */
const sitePages: ReadonlyArray<{
	path: string;
	changeFrequency: "daily" | "weekly";
	priority: number;
}> = [
	{ path: "/", changeFrequency: "daily", priority: 1.0 },
	{ path: "/blog", changeFrequency: "weekly", priority: 0.8 },
	{ path: "/changelog", changeFrequency: "weekly", priority: 0.8 },
	{ path: "/community", changeFrequency: "weekly", priority: 0.8 },
	{ path: "/enterprise", changeFrequency: "weekly", priority: 0.8 },
	{ path: "/pricing", changeFrequency: "weekly", priority: 0.8 },
	{ path: "/products/framework", changeFrequency: "weekly", priority: 0.8 },
	{
		path: "/products/infrastructure",
		changeFrequency: "weekly",
		priority: 0.8,
	},
];

/**
 * Every site page in every language, every English docs page, the docs pages translated into Greek and
 * Polish, the blog posts and the legal documents. A docs page or legal document shown in English under
 * another language is left out: its canonical URL is the English page. A page carries a date only when the
 * date of its last change is known.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const basePages: MetadataRoute.Sitemap = i18n.languages.flatMap((lang) =>
		sitePages.map((page) => {
			const { canonical, languages } = getAlternates(page.path, lang);
			return {
				url: canonical,
				changeFrequency: page.changeFrequency,
				priority: page.priority,
				alternates: { languages },
			};
		}),
	);

	const translated = new Map<string, (typeof i18n.languages)[number][]>();
	for (const lang of i18n.languages) {
		for (const page of source.getPages(lang)) {
			if (isFallbackPage(page.path, lang)) continue;
			const path = splitLangPath(page.url).path;
			translated.set(path, [...(translated.get(path) ?? []), lang]);
		}
	}
	const docPages: MetadataRoute.Sitemap = i18n.languages.flatMap((lang) =>
		source
			.getPages(lang)
			.filter((page) => !isFallbackPage(page.path, lang))
			.map((page) => {
				const path = splitLangPath(page.url).path;
				const { canonical, languages } = getAlternates(
					path,
					lang,
					translated.get(path),
				);
				return {
					url: canonical,
					lastModified: page.data.lastModified,
					changeFrequency: "weekly" as const,
					priority: 0.7,
					alternates: { languages },
				};
			}),
	);

	const blogPages: MetadataRoute.Sitemap = blogs.getPages().map((page) => ({
		url: `${siteOrigin}${page.url.replace("/blogs/", "/blog/")}`,
		lastModified: page.data.date,
		changeFrequency: "monthly",
		priority: 0.6,
	}));

	const legalPages: MetadataRoute.Sitemap = legal.getPages().map((page) => ({
		url: `${siteOrigin}${page.url}`,
		changeFrequency: "monthly",
		priority: 0.3,
	}));

	return [...basePages, ...docPages, ...blogPages, ...legalPages];
}
