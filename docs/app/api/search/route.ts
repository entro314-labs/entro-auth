import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/lib/source";

// The search index is built once at build time and served as a static file.
export const dynamic = "force-static";
export const revalidate = false;

export const { staticGET: GET } = createFromSource(source);
