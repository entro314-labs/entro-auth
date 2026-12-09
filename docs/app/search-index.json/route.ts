import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

// Development serves the index from here. Production builds save this response once, at build time, as one file
// per language, /_next/static/search-index.<lang>.json (scripts/export-build-output.ts), which the search dialog
// fetches instead. The deployed Worker cannot build it: it does not carry the docs page modules.
export const dynamic = "force-static";
export const revalidate = false;

/**
 * One index per language, each with every page of that language (untranslated pages are indexed with their
 * English text under the language's URLs). Greek uses ZBSearch's Greek word splitter; Polish has no tokenizer or
 * stemmer in ZBSearch, so it and English keep the default multilingual one. None of the three is stemmed.
 */
export const { staticGET: GET } = createFromSource(source, {
	localeMap: { en: "multilingual", el: "greek", pl: "multilingual" },
});
