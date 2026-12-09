import type { Item, Node } from "fumadocs-core/page-tree";
import type { InferPageType } from "fumadocs-core/source";
import { llms } from "fumadocs-core/source";
import type { ApiMethodOptions } from "./api-method";
import { generateApiMethodExamples, parseApiMethod } from "./api-method";
import { readBuildOutput } from "./build-output";
import type { DocsVersion } from "./docs-versions";
import { getVersionById, latestVersion } from "./docs-versions";
import type { Lang } from "./i18n";
import {
	i18n,
	isFallbackPage,
	languageInfo,
	prefixedLanguages,
	splitLangPath,
} from "./i18n";
import { scopeMarkdownLinks } from "./markdown-links";
import type { source } from "./source";

const docsPathPattern = /^\/docs(?:\/|$)/;
const productionUrl = new URL("https://auth.entro314.com");
const llmsDescription =
	"The most comprehensive authentication framework for TypeScript";
function unwrapCodeBlock(markdown: string): string {
	const lines = markdown.trim().split("\n");
	if (lines[0]?.startsWith("```") && lines.at(-1)?.trim() === "```") {
		return lines.slice(1, -1).join("\n");
	}
	return markdown.trim();
}

function formatNote(note: string | undefined): string {
	return note ? `> **Note:** ${note}\n\n` : "";
}

/**
 * The Markdown form of an `<APIMethod>`: the endpoint line, notes, client and server calls and the type definition.
 * `source` is the type definition written as the element's children, with or without its code fence.
 */
export function apiMethodMarkdown(
	props: ApiMethodOptions,
	source: string,
): string {
	const options = { ...props, method: props.method ?? "GET" };
	const sections = [`**Endpoint:** \`${options.method} ${options.path}\``];
	if (options.note) sections.push(formatNote(options.note).trimEnd());

	const definition = parseApiMethod(unwrapCodeBlock(source));
	if (!definition.functionName) {
		if (source.trim()) sections.push(source.trim());
		return sections.join("\n\n");
	}

	const examples = generateApiMethodExamples(definition, options);

	if (!options.isServerOnly && !options.isExternalOnly) {
		sections.push(
			`### Client Side\n\n${formatNote(options.clientOnlyNote)}\`\`\`ts\n${examples.client}\n\`\`\``,
		);
	}
	if (!options.isClientOnly) {
		sections.push(
			`### Server Side\n\n${formatNote(options.serverOnlyNote)}\`\`\`ts\n${examples.server}\n\`\`\``,
		);
	}
	sections.push(
		`### Type Definition\n\n\`\`\`ts\n${definition.typeDefinition}\n\`\`\``,
	);

	return sections.join("\n\n");
}

/**
 * A docs page as Markdown for assistants: title, canonical URL, description and content, with links kept in the
 * page's version and language. A page shown in English under another language says so first.
 *
 * The deployed Worker reads the copy the build saved for the page's `.md` URL (lib/build-output.ts). The URL is the
 * whole key because the docs have one version.
 */
export async function getLLMText(
	docPage: InferPageType<typeof source>,
	version: DocsVersion,
): Promise<string> {
	const saved = await readBuildOutput(getMarkdownPageUrl(docPage.url));
	if (saved) return saved.text();

	// The page must come from getPage() with `llmPageProps` (components/llm-page-props.ts), so <APIMethod> renders its Markdown form.
	const renderedContent = await docPage.data.getText("processed");
	const lang = pageLang(docPage);
	const processedContent = scopeMarkdownLinks(renderedContent, version, lang);
	const fallbackNote = isFallbackPage(docPage.path, lang)
		? `> This page is not translated into ${languageInfo[lang].name} yet; the English text follows. English page: ${new URL(splitLangPath(docPage.url).path, productionUrl)}\n\n`
		: "";

	const versionNote =
		version.id !== "latest"
			? `> You are reading Entro Auth documentation for \`${version.label}\`. This is not the current stable release. APIs may differ from the latest stable version.\n\n`
			: "";

	return `${versionNote}${fallbackNote}# ${docPage.data.title} (${docPage.url})

${docPage.data.description || ""}

${processedContent}
`;
}

export function getLLMsIndexTitle(version?: DocsVersion): string {
	return version && version.id !== "latest"
		? `Entro Auth Documentation — ${version.label}`
		: "Entro Auth Documentation";
}

/** The language of a page from the docs loader (English without i18n). */
function pageLang(page: { locale?: string }): Lang {
	return (
		i18n.languages.find((lang) => lang === page.locale) ?? i18n.defaultLanguage
	);
}

export function getDocsLLMsIndexUrl(
	version: DocsVersion,
	baseUrl?: URL,
	lang: Lang = i18n.defaultLanguage,
): string {
	const prefix = lang === i18n.defaultLanguage ? "" : `/${lang}`;
	const path =
		version.id === "latest"
			? `${prefix}/docs/llms.txt`
			: `${prefix}/docs/${version.id}/llms.txt`;
	return baseUrl ? new URL(path, baseUrl).toString() : path;
}

export function getRootLLMsIndex(versions: readonly DocsVersion[]): string {
	const versionLinks = versions
		.map(
			(version) =>
				`- [${version.label}](${getDocsLLMsIndexUrl(version, productionUrl)}): Documentation for the ${version.releaseLine}.x release line.`,
		)
		.join("\n");
	const languageLinks = prefixedLanguages
		.map(
			(lang) =>
				`- [${languageInfo[lang].name}](${getDocsLLMsIndexUrl(latestVersion, productionUrl, lang)}): Translated pages (\`${lang}\`).`,
		)
		.join("\n");

	return `# Entro Auth

> ${llmsDescription}

Use the documentation version that matches the Entro Auth version installed in the project. Find a relevant page in an index, then fetch its \`.md\` URL for clean Markdown. Cite the canonical URL without the \`.md\` suffix.

## Documentation

- [Current documentation index](https://auth.entro314.com/docs/llms.txt): All pages for the latest stable release.
- [Documentation MCP server](https://mcp.auth.entro314.com/mcp): Search and retrieve Entro Auth documentation from MCP-capable clients.

## Versions

${versionLinks}

## Languages

The documentation is written in English. These indexes list the pages translated into another language; a page that is not translated yet is served in English at the same address.

${languageLinks}`;
}

export function getMarkdownPageUrl(url: string, baseUrl?: URL): string {
	if (!docsPathPattern.test(splitLangPath(url).path)) return url;
	const parsed = new URL(url, productionUrl);
	const pathname = parsed.pathname.replace(/\/+$/, "");
	const markdownUrl = `${pathname}.md${parsed.search}${parsed.hash}`;
	return baseUrl ? new URL(markdownUrl, baseUrl).toString() : markdownUrl;
}

export function getLegacyMarkdownTarget(slug: string[]): string | null {
	if (slug.length === 1) {
		const version = getVersionById(slug[0]);
		if (version && version.id !== "latest") {
			return `/docs/${version.id}/llms.txt`;
		}
	}

	const lastSegment = slug.at(-1);
	if (
		!lastSegment ||
		(!lastSegment.endsWith(".md") && lastSegment.includes("."))
	) {
		return null;
	}

	const markdownSlug = lastSegment.endsWith(".md")
		? slug
		: [...slug.slice(0, -1), `${lastSegment}.md`];
	return markdownSlug[0] === "docs"
		? `/${markdownSlug.join("/")}`
		: `/docs/${markdownSlug.join("/")}`;
}

function withMarkdownPageUrl(node: Item): Item {
	return { ...node, url: getMarkdownPageUrl(node.url, productionUrl) };
}

function withMarkdownPageUrls(node: Node): Node {
	if (node.type === "page") return withMarkdownPageUrl(node);
	if (node.type === "separator") return node;
	return {
		...node,
		index: node.index ? withMarkdownPageUrl(node.index) : undefined,
		children: node.children.map(withMarkdownPageUrls),
	};
}

/** Drop the pages of a tree that are shown in English under another language, and folders left empty. */
function onlyTranslated(
	nodes: Node[],
	isTranslated: (node: Item) => boolean,
): Node[] {
	return nodes.flatMap((node): Node[] => {
		if (node.type === "separator") return [node];
		if (node.type === "page") return isTranslated(node) ? [node] : [];
		const index =
			node.index && isTranslated(node.index) ? node.index : undefined;
		const children = onlyTranslated(node.children, isTranslated);
		if (!index && !children.some((child) => child.type !== "separator"))
			return [];
		return [{ ...node, index, children }];
	});
}

/**
 * The `llms.txt` index of a docs version in a language. Other languages list only their translated pages,
 * since the untranslated ones are the English pages the English index already lists.
 */
export function getLLMsIndex(
	loader: typeof source,
	version?: DocsVersion,
	lang: Lang = i18n.defaultLanguage,
): string {
	const formatter = llms(loader);
	const pageTree = loader.getPageTree(lang);
	// The page tree is built without references to its pages (`noRef`), so pages are matched by URL.
	const translatedUrls = new Set(
		loader
			.getPages(lang)
			.filter((page) => !isFallbackPage(page.path, lang))
			.map((page) => page.url),
	);
	const nodes =
		lang === i18n.defaultLanguage
			? pageTree.children
			: onlyTranslated(pageTree.children, (node) =>
					translatedUrls.has(node.url),
				);
	const body = nodes
		.map((node) => formatter.indexNode(withMarkdownPageUrls(node), lang))
		.join("\n");
	const sections = [
		`# ${getLLMsIndexTitle(version)}`,
		"",
		`> ${llmsDescription}`,
	];
	if (version) {
		sections.push(
			"",
			`This index covers the Entro Auth ${version.releaseLine}.x documentation.`,
		);
	}
	if (lang !== i18n.defaultLanguage) {
		sections.push(
			"",
			`It lists the pages translated into ${languageInfo[lang].name} (\`${lang}\`). Every other page is in English: [English index](${getDocsLLMsIndexUrl(version ?? latestVersion, productionUrl)}).`,
		);
	}
	sections.push("", "## Documentation", "", body);
	return sections.join("\n");
}

export function getLLMNotFound(path: string): string {
	return `# Documentation Page Not Found

The Markdown document \`${path}\` does not exist.

## Find the correct page

- [Current documentation index](https://auth.entro314.com/docs/llms.txt)
- [Documentation versions](https://auth.entro314.com/llms.txt)
- [Documentation MCP server](https://mcp.auth.entro314.com/mcp)`;
}
