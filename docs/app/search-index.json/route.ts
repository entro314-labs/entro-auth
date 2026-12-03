import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

// Development serves the index from here. Production builds save this response once, at build time, as
// /_next/static/search-index.json (scripts/export-search-index.ts), which the search dialog fetches instead.
export const dynamic = "force-static";
export const revalidate = false;

export const { staticGET: GET } = createFromSource(source);
