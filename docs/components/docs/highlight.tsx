import "server-only";
import type { Element, Root } from "hast";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import type { ReactNode } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import type { HighlighterCore } from "shiki/core";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { irisCodeTheme } from "@/lib/shiki-theme";
import { CodeFrame } from "./code";

/** The languages `<Code>` highlights. Only their grammars are bundled, not every language Shiki knows. */
export type CodeLang = "ts" | "typescript" | "tsx" | "sql" | "prisma";

let highlighter: Promise<HighlighterCore> | undefined;

function getHighlighter(): Promise<HighlighterCore> {
	highlighter ??= createHighlighterCore({
		themes: [irisCodeTheme],
		langs: [
			import("shiki/langs/typescript.mjs"),
			import("shiki/langs/tsx.mjs"),
			import("shiki/langs/sql.mjs"),
			import("shiki/langs/prisma.mjs"),
		],
		engine: createJavaScriptRegexEngine(),
	});
	return highlighter;
}

/**
 * Highlights code on the server with the same theme and frame as MDX code blocks, for components that build
 * code from data (API method examples, schemas).
 */
export async function Code({
	code,
	lang,
	title,
}: {
	code: string;
	lang: CodeLang;
	title?: ReactNode;
}) {
	const tree: Root = (await getHighlighter()).codeToHast(code, {
		lang,
		theme: irisCodeTheme,
	});
	const pre = tree.children.find(
		(node): node is Element =>
			node.type === "element" && node.tagName === "pre",
	);
	const body = pre
		? toJsxRuntime(
				{ type: "root", children: pre.children },
				{ Fragment, jsx, jsxs },
			)
		: code;
	return (
		<CodeFrame
			title={title}
			className="shiki"
			style={{ backgroundColor: "var(--shiki-background)" }}
		>
			{body}
		</CodeFrame>
	);
}
