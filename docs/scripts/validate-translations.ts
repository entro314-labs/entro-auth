import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { visit } from "unist-util-visit";
import { getHeadingId, parseWithHeadingIds } from "../lib/heading-ids.ts";
import { prefixedLanguages } from "../lib/i18n.ts";

/**
 * Finds translations that have drifted from their English page. A translation keeps the English page's lines: each
 * line is translated on the line it has in English, with the same structure (content/TRANSLATING.md).
 * A page without a translation is not an error; the site shows the English page.
 */

const contentDirectory = process.argv[2] ?? "content/docs";

/** The frontmatter keys whose values are translated; every other line of the frontmatter must be equal. */
const translatedKeys = new Set(["title", "description", "sidebarTitle"]);

const translationPattern = new RegExp(
	`\\.(${prefixedLanguages.join("|")})\\.mdx$`,
);

interface Heading {
	depth: number;
	id: string | undefined;
}

interface Page {
	lines: string[];
	/** The line number of the closing `---`, or 0 without frontmatter. */
	frontmatterEnd: number;
	/** The numbers of the lines in fenced code blocks, fences included. */
	code: Set<number>;
	/** The lines of `import` and `export` statements, with the `description` strings emptied. */
	esm: Map<number, string>;
	headings: Map<number, Heading>;
}

interface Finding {
	line: number;
	message: string;
}

async function readPage(path: string): Promise<Page> {
	const content = readFileSync(path, "utf8");
	const lines = content.split("\n");
	const page: Page = {
		lines,
		frontmatterEnd: lines[0] === "---" ? lines.indexOf("---", 1) + 1 : 0,
		code: new Set(),
		esm: new Map(),
		headings: new Map(),
	};
	const tree = await parseWithHeadingIds(content).catch((cause: unknown) => {
		throw new Error(`${path}: cannot be parsed`, { cause });
	});
	visit(tree, ["code", "heading", "mdxjsEsm"] as const, (node) => {
		// `remarkHeading` adds no node to these pages, so every node has its place in the file.
		if (!node.position) return;
		const start = node.position.start.line;
		if (node.type === "heading") {
			page.headings.set(start, { depth: node.depth, id: getHeadingId(node) });
			return;
		}
		if (node.type === "code") {
			for (let line = start; line <= node.position.end.line; line++) {
				page.code.add(line);
			}
			return;
		}
		if (node.type === "mdxjsEsm") {
			// The descriptions of `<DatabaseTable>` fields are text the page shows, so they are translated.
			const statement = node.value.replace(
				/(\bdescription:\s*)(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/g,
				'$1""',
			);
			for (const [index, line] of statement.split("\n").entries()) {
				page.esm.set(start + index, line);
			}
		}
	});
	return page;
}

function getFrontmatterKey(line: string) {
	return /^([\w-]+):/.exec(line)?.[1];
}

const codeSpanPattern = /(?<!`)(`+)(?!`).+?(?<!`)\1(?!`)/g;

function getCodeSpans(line: string) {
	return line.match(codeSpanPattern) ?? [];
}

function withoutCodeSpans(line: string) {
	return line.replace(codeSpanPattern, "");
}

/** The targets of Markdown links and images, and of `href` attributes. A link's title is text, not target. */
function getLinkTargets(line: string) {
	return [
		...withoutCodeSpans(line).matchAll(
			/\]\(\s*((?:[^\s()]|\([^\s()]*\))*)|\bhref=(?:"([^"]*)"|\{([^}]*)\})/g,
		),
	].map((match) => match[1] ?? match[2] ?? match[3] ?? "");
}

function getComponentTags(line: string) {
	return withoutCodeSpans(line).match(/<\/?[A-Z][\w.]*/g) ?? [];
}

/** A `|` in a cell is written `\|`, in inline code too. */
function countTableCells(line: string) {
	const row = line.trim();
	if (!row.startsWith("|")) return 0;
	return row.replace(/\|$/, "").match(/(?<!\\)\|/g)?.length ?? 0;
}

/** What `actual` lacks and what it has too much of, or undefined when both hold the same items in any order. */
function describeDifference(expected: string[], actual: string[]) {
	const extra = [...actual];
	const missing = expected.filter((item) => {
		const index = extra.indexOf(item);
		if (index === -1) return true;
		extra.splice(index, 1);
		return false;
	});
	if (missing.length === 0 && extra.length === 0) return undefined;
	return [
		missing.length > 0 && `missing ${missing.join(", ")}`,
		extra.length > 0 && `not in English ${extra.join(", ")}`,
	]
		.filter(Boolean)
		.join("; ");
}

function compareFrontmatterLine(english: string, translated: string) {
	const key = getFrontmatterKey(english);
	if (key !== getFrontmatterKey(translated)) {
		return [`frontmatter: expected the key of "${english}"`];
	}
	if (english === translated) return [];
	if (key !== undefined && translatedKeys.has(key)) return [];
	return [`frontmatter: expected "${english}"`];
}

function compareHeading(
	english: Heading | undefined,
	translated: Heading | undefined,
	translatedLine: string,
) {
	if (!english && !translated) return [];
	if (!english) return ["heading: the English line is not a heading"];
	if (!translated) return ["heading: the English line is a heading"];
	const messages: string[] = [];
	if (english.depth !== translated.depth) {
		messages.push(
			`heading: level ${translated.depth}, expected ${english.depth}`,
		);
	}
	// The formatter writes `[#slug]` as `\[#slug]`.
	const anchor = /\\?\[#([^\]]+)\]\s*$/.exec(translatedLine)?.[1];
	if (anchor === undefined) {
		messages.push(`anchor: missing, expected [#${english.id}]`);
	} else if (anchor !== english.id) {
		messages.push(`anchor: [#${anchor}], expected [#${english.id}]`);
	}
	return messages;
}

function compareLine(english: Page, translated: Page, line: number) {
	const source = english.lines[line - 1] ?? "";
	const target = translated.lines[line - 1] ?? "";
	if (line <= english.frontmatterEnd) {
		return compareFrontmatterLine(source, target);
	}
	if (english.code.has(line) || translated.code.has(line)) {
		return source === target ? [] : ["code: differs from the English line"];
	}
	if ((source.trim() === "") !== (target.trim() === "")) {
		return [
			`blank line: the ${source.trim() === "" ? "English" : "translated"} line is blank, the other is not`,
		];
	}

	const messages: string[] = [];
	if (english.esm.get(line) !== translated.esm.get(line)) {
		messages.push(
			"import/export: differs from the English line (only `description` strings are translated)",
		);
	}
	messages.push(
		...compareHeading(
			english.headings.get(line),
			translated.headings.get(line),
			target,
		),
	);
	const codeSpans = describeDifference(
		getCodeSpans(source),
		getCodeSpans(target),
	);
	if (codeSpans) messages.push(`inline code: ${codeSpans}`);
	// Word order may move a link within its line, so the order of the targets is free.
	const links = describeDifference(
		getLinkTargets(source),
		getLinkTargets(target),
	);
	if (links) messages.push(`links: ${links}`);
	const sourceTags = getComponentTags(source).join(" ");
	const targetTags = getComponentTags(target).join(" ");
	if (sourceTags !== targetTags) {
		messages.push(`components: "${targetTags}", expected "${sourceTags}"`);
	}
	const sourceCells = countTableCells(source);
	const targetCells = countTableCells(target);
	if (sourceCells !== targetCells) {
		messages.push(`table: ${targetCells} cells, expected ${sourceCells}`);
	}
	return messages;
}

function comparePages(english: Page, translated: Page): Finding[] {
	const findings: Finding[] = [];
	const lineCount = Math.min(english.lines.length, translated.lines.length);
	for (let line = 1; line <= lineCount; line++) {
		for (const message of compareLine(english, translated, line)) {
			findings.push({ line, message });
		}
	}
	if (english.lines.length === translated.lines.length) return findings;
	// After an added or missing line everything is shifted: only the first difference says something.
	return [
		{
			line: findings[0]?.line ?? lineCount + 1,
			message: `line count: ${translated.lines.length} lines, expected ${english.lines.length}; the first difference is here`,
		},
	];
}

function getEnglishPages(directory: string): string[] {
	return readdirSync(directory, { withFileTypes: true }).flatMap((item) => {
		const path = join(directory, item.name);
		if (item.isDirectory()) return getEnglishPages(path);
		if (!item.name.endsWith(".mdx") || translationPattern.test(item.name)) {
			return [];
		}
		return [path];
	});
}

const errors: string[] = [];
let translationCount = 0;

for (const englishPath of getEnglishPages(contentDirectory)) {
	const translations = prefixedLanguages
		.map((lang) => englishPath.replace(/\.mdx$/, `.${lang}.mdx`))
		.filter((path) => existsSync(path));
	if (translations.length === 0) continue;
	const english = await readPage(englishPath);
	for (const path of translations) {
		translationCount++;
		for (const { line, message } of comparePages(
			english,
			await readPage(path),
		)) {
			errors.push(`${path}:${line}: ${message}`);
		}
	}
}

if (translationCount === 0) {
	throw new Error(`${contentDirectory}: no translated pages found`);
}
if (errors.length > 0) {
	throw new Error(
		`${errors.length} differences between translations and their English pages:\n${errors.join("\n")}`,
	);
}

console.log(`[validate-translations] ${translationCount} translations passed`);
