import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "../lib/utils";

export type DividerTone = "soft" | "default" | "strong";

export interface DividerProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"children"
> {
	/** Runs top to bottom and stretches to its row's height instead of across its parent. */
	vertical?: boolean;
	/** Line colour: `--line-soft`, `--line` or `--line-strong`. */
	tone?: DividerTone;
	/** A short label set into a horizontal line, such as "or" or a date. Ignored when `vertical`. */
	label?: ReactNode;
	/** Where the label sits along the line. */
	align?: "start" | "center" | "end";
	/**
	 * Pulls the line 1px into the box before it so it can stand in for that box's border, taking no
	 * space.
	 */
	flush?: boolean;
	/** Purely visual: hides it from assistive tech instead of announcing a separator. */
	decorative?: boolean;
}

const tones: Record<DividerTone, string> = {
	soft: "[--divider-color:var(--line-soft)]",
	default: "[--divider-color:var(--line)]",
	strong: "[--divider-color:var(--line-strong)]",
};

/**
 * A hairline between two pieces of content, horizontal or vertical, with an optional label set into
 * it.
 */
export function Divider({
	vertical = false,
	tone = "default",
	label,
	align = "center",
	flush = false,
	decorative = false,
	className,
	...props
}: DividerProps) {
	const labelled = !vertical && label != null && label !== false;
	return (
		<div
			{...props}
			role={decorative ? "none" : "separator"}
			aria-orientation={
				decorative ? undefined : vertical ? "vertical" : "horizontal"
			}
			// A separator's children are not read, so a text label becomes its name.
			aria-label={
				props["aria-label"] ??
				(labelled && !decorative && typeof label === "string"
					? label
					: undefined)
			}
			className={cn(
				"shrink-0",
				tones[tone],
				vertical
					? "min-h-4 w-px self-stretch bg-(--divider-color)"
					: labelled
						? // The line runs on both sides of the label as flex items, so the label needs no background to cut it.
							cn(
								"flex w-full items-center gap-3 before:h-px before:flex-1 before:bg-(--divider-color) after:h-px after:flex-1 after:bg-(--divider-color)",
								align === "start" && "before:content-none",
								align === "end" && "after:content-none",
							)
						: "h-px w-full bg-(--divider-color)",
				flush && (vertical ? "relative -ms-px" : "relative -mt-px"),
				className,
			)}
		>
			{labelled ? (
				<span className="text-xs/none font-medium tracking-body whitespace-nowrap text-ink-2">
					{label}
				</span>
			) : null}
		</div>
	);
}

export default Divider;
