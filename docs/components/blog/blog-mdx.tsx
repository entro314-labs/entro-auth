import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";
import { CodeFrame } from "@/components/docs/code";
import { cn } from "@/components/iris/lib/utils";
import { Link } from "@/components/locale-link";
import { BlogTweet } from "@/components/mdx/tweet";

type CalloutType = "info" | "warn" | "warning" | "error" | "success" | "none";

/** The edge colour of a callout, by its type. */
const calloutEdges: Record<CalloutType, string> = {
	info: "border-l-accent",
	warn: "border-l-orange",
	warning: "border-l-orange",
	error: "border-l-red",
	success: "border-l-green",
	none: "border-l-line-strong",
};

const headerLabelTones = {
	default: "text-record",
	info: "text-accent-ink",
	warning: "text-orange",
} as const;

function Callout({
	type = "info",
	title,
	children,
}: {
	type?: CalloutType;
	title?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<div
			className={cn(
				"my-6 rounded-card border border-l-2 border-line bg-surface px-5 py-4 text-[15px] leading-body text-ink-2 [&>:first-child]:mt-0 [&>:last-child]:mb-0",
				calloutEdges[type],
			)}
		>
			{title ? <p className="mb-1 font-medium text-ink">{title}</p> : null}
			{children}
		</div>
	);
}

function Anchor({ href, children, ...props }: ComponentProps<"a">) {
	if (href === undefined || /^([a-z]+:|\/\/)/i.test(href)) {
		return (
			<a href={href} target="_blank" rel="noreferrer noopener" {...props}>
				{children}
			</a>
		);
	}
	return (
		<Link href={href} {...props}>
			{children}
		</Link>
	);
}

/**
 * The components a blog post's MDX renders with, set in Iris tokens: code blocks in the site's code
 * frame, links through next/link (external ones in a new tab), and the post-only pieces (TLDR,
 * Callout, HeaderLabel, Contributors, Tweet). Everything else is typeset by the surrounding `Prose`.
 */
export const blogMdxComponents: MDXComponents = {
	img: defaultMdxComponents.img,
	a: Anchor,
	pre: ({
		children,
		icon: _icon,
		...props
	}: ComponentProps<"pre"> & { icon?: string }) => (
		<CodeFrame {...props}>{children}</CodeFrame>
	),
	Callout,
	Tweet: BlogTweet,
	TLDR: ({ children }: { children?: ReactNode }) => (
		<aside className="my-8 rounded-card bg-inset px-5 py-4 text-[15px] leading-body [&>:last-child]:mb-0">
			<p className="voice mt-0 mb-2 text-micro tracking-[0.1em] text-record uppercase select-none">
				TL;DR
			</p>
			{children}
		</aside>
	),
	HeaderLabel: ({
		children,
		variant = "default",
	}: {
		children?: ReactNode;
		variant?: keyof typeof headerLabelTones;
	}) => (
		<span
			data-header-label="true"
			className={cn(
				"voice mt-10 block text-micro tracking-[0.1em] uppercase select-none [&+h2]:mt-2 [&+h3]:mt-2",
				headerLabelTones[variant],
			)}
		>
			{children}
		</span>
	),
	Contributors: ({ usernames }: { usernames: string[] }) => (
		<div className="not-prose my-4 flex flex-wrap gap-1.5">
			{usernames.map((username) => (
				<a
					key={username}
					href={`https://github.com/${username}`}
					target="_blank"
					rel="noreferrer noopener"
					className="voice rounded-chip border border-line px-2 py-1 text-xs text-ink-2 no-underline transition-colors hover:border-line-strong hover:text-ink"
				>
					@{username}
				</a>
			))}
		</div>
	),
};
