import { createElement } from "react";
import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "../lib/utils";

export interface ProseProps extends HTMLAttributes<HTMLElement> {
	/** `sm` for long text inside app panels (14px), `md` for articles and docs (16px). */
	size?: "sm" | "md";
	as?: "div" | "article" | "section" | "main";
	/** Rendered Markdown or hand-written article markup. */
	children?: ReactNode;
}

/**
 * Typesetting for long-form content you do not write element by element: rendered Markdown, release
 * notes, help articles. Headings, lists, quotes, code, tables, images and rules get the system's
 * type, colours and rhythm from the `iris-prose` utility in the foundation's animations.css;
 * anything inside `.not-prose` keeps its own styles.
 */
export function Prose({
	size = "md",
	as = "div",
	className,
	...props
}: ProseProps) {
	return createElement(as, {
		...props,
		className: cn(
			"iris-prose",
			size === "sm" ? "text-sm leading-relaxed" : "text-base leading-relaxed",
			className,
		),
	});
}

export default Prose;
