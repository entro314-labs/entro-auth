import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { FileObject, PopulateParams } from "next-validate-link";
import { printErrors, scanURLs, validateFiles } from "next-validate-link";
import { remark } from "remark";
import remarkMdx from "remark-mdx";
import { visit } from "unist-util-visit";
import { docsVersionSources } from "../lib/docs-version-sources.ts";
import { docsVersions, versionedDocsHref } from "../lib/docs-versions.ts";
import type { Lang } from "../lib/i18n.ts";
import { i18n, localizePath, prefixedLanguages } from "../lib/i18n.ts";
import { scopeMarkdownLinks } from "../lib/markdown-links.ts";

const routeEntries: NonNullable<PopulateParams[string]> = [];
const localizedRouteEntries: NonNullable<PopulateParams[string]> = [];
const files: FileObject[] = [];
const markdownParser = remark().use(remarkMdx);
/** A translation file's language suffix: `introduction.el.mdx`. */
const translationPattern = new RegExp(
	`\\.(${prefixedLanguages.join("|")})(?=\\.mdx$)`,
);

interface MarkdownNode {
	type: string;
	value?: string;
	children?: MarkdownNode[];
}

function getNodeText(node: MarkdownNode): string {
	if (node.value !== undefined) return node.value;
	if (!node.children) return "";
	return node.children.map((child) => getNodeText(child)).join("");
}

function createHeadingSlugger() {
	const occurrences = new Map<string, number>();
	return (value: string) => {
		const base = value
			.trim()
			.toLowerCase()
			.replace(/[^\p{L}\p{N}\s_-]/gu, "")
			.replace(/\s+/g, "-");
		const count = occurrences.get(base) ?? 0;
		occurrences.set(base, count + 1);
		return count === 0 ? base : `${base}-${count}`;
	};
}

function getHeadingIds(content: string) {
	const slug = createHeadingSlugger();
	const headings: string[] = [];
	const tree = markdownParser.parse(content);
	visit(tree, "heading", (node) => {
		// A translated heading keeps its English anchor as `## Text [#anchor]` (content/TRANSLATING.md).
		const text = getNodeText(node);
		const customId = /\s*\[#([^\]]+)\]\s*$/.exec(text);
		headings.push(customId?.[1] ?? slug(text));
	});
	visit(tree, ["mdxJsxFlowElement", "mdxJsxTextElement"] as const, (node) => {
		if (!node.name || !/^h[1-6]$/.test(node.name)) return;
		for (const attribute of node.attributes) {
			if (
				attribute.type === "mdxJsxAttribute" &&
				attribute.name === "id" &&
				typeof attribute.value === "string"
			) {
				headings.push(attribute.value);
				break;
			}
		}
	});
	return headings;
}

function getMdxFiles(directory: string): string[] {
	const mdxFiles: string[] = [];
	for (const item of readdirSync(directory, { withFileTypes: true })) {
		const itemPath = join(directory, item.name);
		if (item.isDirectory()) mdxFiles.push(...getMdxFiles(itemPath));
		else if (item.name.endsWith(".mdx")) mdxFiles.push(itemPath);
	}
	return mdxFiles;
}

function normalizeTrailingSlashAnchors(content: string) {
	return content.replace(/(\/docs\/[^\s"'()<>{}\]]+?)\/#([\w-]+)/g, "$1#$2");
}

for (const version of docsVersions) {
	const contentDirectory = join(
		"content",
		docsVersionSources[version.id].contentDirectory,
	);
	const mdxFiles = getMdxFiles(contentDirectory);
	if (mdxFiles.length === 0) {
		throw new Error(
			`${contentDirectory}: no MDX files found. Run sync-versions first.`,
		);
	}
	/** Heading ids of each page in each language, by its slug; English fills in for untranslated pages. */
	const pages = new Map<string, Map<Lang, string[]>>();
	for (const filePath of mdxFiles) {
		const translation = translationPattern.exec(filePath);
		const lang: Lang =
			prefixedLanguages.find((code) => code === translation?.[1]) ??
			i18n.defaultLanguage;
		const segments = relative(contentDirectory, filePath)
			.replace(translationPattern, "")
			.replace(/\.mdx$/, "")
			.split(/[\\/]/);
		if (segments[0] === "examples") continue;
		if (segments.at(-1) === "index") segments.pop();

		const canonicalUrl = `/docs/${segments.join("/")}`.replace(/\/$/, "");
		const url = localizePath(versionedDocsHref(canonicalUrl, version), lang);
		const rawContent = readFileSync(filePath, "utf8");
		const content = normalizeTrailingSlashAnchors(
			scopeMarkdownLinks(rawContent, version, lang),
		);
		const slug = version.id !== "latest" ? [version.id, ...segments] : segments;
		const key = slug.join("/");
		const byLang = pages.get(key) ?? new Map<Lang, string[]>();
		byLang.set(lang, getHeadingIds(rawContent));
		pages.set(key, byLang);
		if (lang === i18n.defaultLanguage) {
			routeEntries.push({ value: { slug }, hashes: byLang.get(lang) });
		}
		files.push({ path: filePath, content, url });
	}
	// Every page exists in every language: translated, or the English page with a notice.
	for (const [key, byLang] of pages) {
		const english = byLang.get(i18n.defaultLanguage);
		if (!english)
			throw new Error(`docs/${key}: a translation without an English page`);
		for (const lang of prefixedLanguages) {
			localizedRouteEntries.push({
				value: { lang, slug: key === "" ? [] : key.split("/") },
				hashes: byLang.get(lang) ?? english,
			});
		}
	}
}

const scanned = await scanURLs({
	preset: "next",
	cwd: process.cwd(),
	populate: {
		"(en)/docs/[[...slug]]": routeEntries,
		"[lang]/docs/[[...slug]]": localizedRouteEntries,
		...Object.fromEntries(
			[
				"[lang]",
				"[lang]/(site)",
				"[lang]/(site)/blog",
				"[lang]/(site)/changelog",
				"[lang]/(site)/community",
				"[lang]/(site)/enterprise",
				"[lang]/(site)/legal",
				"[lang]/(site)/pricing",
				"[lang]/(site)/products",
			].map((route) => [
				route,
				prefixedLanguages.map((lang) => ({ value: { lang } })),
			]),
		),
	},
});

printErrors(
	await validateFiles(files, {
		scanned,
		markdown: {
			components: {
				Card: { attributes: ["href"] },
				Link: { attributes: ["href"] },
			},
		},
		checkRelativePaths: "as-url",
		whitelist: (url) =>
			url === "/docs" ||
			prefixedLanguages.some((lang) => url === `/${lang}/docs`) ||
			url === "/dashboard" ||
			url === "/llms.txt" ||
			url.startsWith("chrome://"),
	}),
	true,
);

console.log(`[validate-links] ${files.length} documents passed`);
