import type { Lang } from "./i18n";

/**
 * The search index of a language. Production serves one exported file per language from the static assets
 * (app/search-index/[lang]/route.ts, saved by scripts/export-build-output.ts); development serves every language
 * from app/search-index.json/route.ts and filters by locale.
 */
export function searchIndexSource(
	lang: Lang,
	production: boolean,
): { from: string; locale?: Lang } {
	return production
		? { from: `/_next/static/search-index.${lang}.json` }
		: { from: "/search-index.json", locale: lang };
}
