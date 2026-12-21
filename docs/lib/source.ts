import { loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineCollections, defineDocs } from "fumadocs-mdx/macro";
import * as z from "zod";
import type { DocsVersionId } from "./docs-versions";
import { i18n } from "./i18n";
import { pageTreePlugin } from "./page-tree";

// Collections are fumadocs-mdx macros: the bundler plugin reads each call statically, so every call is a
// top-level const with its options written inline and `dir`/`async`/`lastModified` as literals.
// MDX options shared by all of them are in `source.config.ts`.

const docs = defineDocs({
	dir: "content/docs",
	docs: {
		schema: pageSchema.extend({
			sidebarBadge: z.string().min(1).optional(),
			sidebarTitle: z.string().min(1).optional(),
		}),
		async: true,
		lastModified: true,
	},
});

// Blog posts and legal pages render `body` and `toc` without `load()`, so they are bundled upfront.
const blogCollection = defineCollections({
	type: "doc",
	dir: "content/blogs",
	async: false,
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		draft: z.boolean().optional(),
		author: z
			.object({
				name: z.string(),
				avatar: z.string(),
				twitter: z.string().optional(),
			})
			.optional(),
		image: z
			.union([
				z.string(),
				z.object({
					light: z.string(),
					dark: z.string(),
				}),
			])
			.optional(),
		tags: z.array(z.string()).optional(),
	}),
});

/** Terms, privacy policy and DPA, rendered at /legal/<slug>. */
const legalCollection = defineCollections({
	type: "doc",
	dir: "content/legal",
	async: false,
	schema: z.object({ title: z.string(), description: z.string() }),
});

const docsPlugins = [pageTreePlugin(), lucideIconsPlugin()];

/**
 * The docs in every language. A translation is a sibling file (`page.el.mdx`, `meta.el.json`); a page without
 * one is served from the English file under the other language's URL (`/el/docs/...`), see `isFallbackPage`.
 */
export const source = loader({
	baseUrl: "/docs",
	source: docs.toFumadocsSource(),
	i18n,
	pageTree: { noRef: true },
	plugins: docsPlugins,
});

const docsSources = {
	latest: source,
} satisfies Record<DocsVersionId, typeof source>;

export function getSourceFor(versionId: DocsVersionId) {
	return docsSources[versionId];
}

export const blogs = loader({
	baseUrl: "/blog",
	source: blogCollection.toFumadocsSource(),
});

export const legal = loader({
	baseUrl: "/legal",
	source: legalCollection.toFumadocsSource(),
});
