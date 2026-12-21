import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

// Development only: the search dialog loads this index and filters it by language. Production serves one index
// per language instead (app/search-index/[lang]/route.ts), which the build saves as static files.
export const dynamic = "force-static";
export const revalidate = false;

/**
 * Every page of every language in one index, each record tagged with its locale (`i18n: true` in the export), so
 * the dialog can filter by language. Untranslated pages are indexed with their English text under the
 * language's URLs. ZBSearch's default multilingual tokenizer splits all three languages; none is stemmed.
 */
export const { staticGET: GET } = createFromSource(source);
