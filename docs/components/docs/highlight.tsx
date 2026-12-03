import "server-only";
import type { Element, Root } from "hast";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import type { ReactNode } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { codeToHast } from "shiki";
import { irisCodeTheme } from "@/lib/shiki-theme";
import { CodeFrame } from "./code";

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
	lang: string;
	title?: ReactNode;
}) {
	const tree: Root = await codeToHast(code, { lang, theme: irisCodeTheme });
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
