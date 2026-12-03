"use client";

import { Check, Copy } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useRef } from "react";
import { useCopyFeedback } from "@/components/iris/lib/use-copy-feedback";
import { cn } from "@/components/iris/lib/utils";

/**
 * The frame every highlighted code block sits in: an optional title bar with the file name, a copy button,
 * and the `<pre>` Shiki produced. MDX `pre` elements and the server-side `<Code>` both render through it.
 */
export function CodeFrame({
	title,
	allowCopy = true,
	className,
	children,
	...pre
}: {
	title?: ReactNode;
	allowCopy?: boolean;
	children: ReactNode;
} & Omit<ComponentProps<"pre">, "title">) {
	const ref = useRef<HTMLPreElement>(null);
	return (
		<figure
			className={cn(
				"not-prose group/code relative my-5 overflow-hidden rounded-card border border-line bg-inset",
				className,
			)}
		>
			{title ? (
				<figcaption className="flex h-10 items-center gap-2 border-b border-line bg-surface px-4">
					<span className="voice truncate text-code-sm text-ink-2">
						{title}
					</span>
				</figcaption>
			) : null}
			{allowCopy ? (
				<CopyCode
					target={ref}
					className={
						title
							? "top-1.5"
							: "top-2 opacity-0 group-hover/code:opacity-100 focus-visible:opacity-100"
					}
				/>
			) : null}
			<pre {...pre} ref={ref} className="code-pre">
				{children}
			</pre>
		</figure>
	);
}

function CopyCode({
	target,
	className,
}: {
	target: React.RefObject<HTMLPreElement | null>;
	className?: string;
}) {
	const { state, copy } = useCopyFeedback();
	return (
		<button
			type="button"
			aria-label={
				state === "copied"
					? "Copied"
					: state === "error"
						? "Could not copy"
						: "Copy code"
			}
			onClick={() => void copy(target.current?.textContent ?? "")}
			className={cn(
				"absolute right-2 z-10 grid size-7 cursor-pointer place-items-center rounded-button bg-surface text-ink-2 shadow-btn transition-[opacity,color] duration-fast hover:text-ink",
				className,
			)}
		>
			{state === "copied" ? (
				<Check size={14} aria-hidden="true" />
			) : (
				<Copy size={14} aria-hidden="true" />
			)}
		</button>
	);
}
