import type { Folder, Root } from "fumadocs-core/page-tree";
import type { AdvancedIndex } from "fumadocs-core/search/server";
import { initAdvancedSearch } from "fumadocs-core/search/server";
import type { Lang } from "@/lib/i18n";
import { i18n, resolveLang } from "@/lib/i18n";
import { source } from "@/lib/source";

// The index of one language, which the build saves as /_next/static/search-index.<lang>.json
// (scripts/export-build-output.ts). The search dialog and the docs MCP server (mcp-server/src/index.ts) read those
// files in production. The deployed Worker cannot build it: it does not carry the docs page modules.
export const dynamic = "force-static";
export const revalidate = false;
export const dynamicParams = false;

export function generateStaticParams(): { lang: Lang }[] {
	return i18n.languages.map((lang) => ({ lang }));
}

function isBreadcrumb(name: unknown): name is string {
	return typeof name === "string" && name.length > 0;
}

/**
 * The breadcrumbs of every page in a page tree, by URL, as Fumadocs' `createFromSource` gives them to the
 * development index (app/search-index.json/route.ts): the names of the folders above a page and of the separator
 * it is listed under, from the root. A page takes the first place it is listed at.
 */
function collectBreadcrumbs(
	folder: Root | Folder,
	parents: string[],
	out: Map<string, string[]>,
): Map<string, string[]> {
	const path = isBreadcrumb(folder.name) ? [...parents, folder.name] : parents;
	if (folder.type === "folder" && folder.index && !out.has(folder.index.url))
		out.set(folder.index.url, path);
	let current = path;
	for (const node of folder.children) {
		if (node.type === "separator")
			current = isBreadcrumb(node.name) ? [...path, node.name] : path;
		else if (node.type === "folder") collectBreadcrumbs(node, current, out);
		else if (!out.has(node.url)) out.set(node.url, current);
	}
	return out;
}

/** Every page of a language, untranslated ones with their English text under the language's URLs. */
async function languageIndexes(lang: Lang): Promise<AdvancedIndex[]> {
	const breadcrumbs = collectBreadcrumbs(
		source.getPageTree(lang),
		[],
		new Map(),
	);
	return Promise.all(
		source.getPages(lang).map(async (page) => ({
			id: `${lang}:${page.url}`,
			title: page.data.title,
			description: page.data.description,
			url: page.url,
			breadcrumbs: breadcrumbs.get(page.url),
			locale: lang,
			structuredData: await page.data.structuredData(),
		})),
	);
}

/**
 * The exported ZBSearch database of one language, in the format the search dialog's `useStaticSearch()` loads.
 * ZBSearch's default multilingual tokenizer splits all three languages; none is stemmed.
 */
export async function GET(
	_request: Request,
	{ params }: RouteContext<"/search-index/[lang]">,
): Promise<Response> {
	const lang = resolveLang((await params).lang);
	const server = initAdvancedSearch({ indexes: () => languageIndexes(lang) });
	return Response.json(await server.export());
}
