import { Link as LinkIcon } from "lucide-react";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";
import { APIMethod } from "@/components/api-method";
import { CommunityAdaptersTable } from "@/components/community-adapters-table";
import { CommunityPluginsTable } from "@/components/community-plugins-table";
import { Features } from "@/components/docs/features";
import {
	AddToCursor,
	DatabaseTable,
	DividerText,
	Endpoint,
	GenerateAppleJwt,
	GenerateSecret,
} from "@/components/docs/mdx-components";
import { Alert } from "@/components/iris/alert/alert";
import type { AlertTone } from "@/components/iris/alert/alert";
import { cn } from "@/components/iris/lib/utils";
import { Link } from "@/components/locale-link";
import { Resource } from "@/components/resource-section";
import { CodeFrame } from "./code";
import {
	Accordion,
	Accordions,
	CodeBlockTab,
	CodeBlockTabs,
	CodeBlockTabsList,
	CodeBlockTabsTrigger,
	File,
	Files,
	Folder,
	Tab,
	Tabs,
} from "./mdx-parts";

const calloutTones: Record<string, { tone: AlertTone; title: string }> = {
	info: { tone: "info", title: "Note" },
	tip: { tone: "success", title: "Tip" },
	success: { tone: "success", title: "Done" },
	warn: { tone: "warning", title: "Warning" },
	warning: { tone: "warning", title: "Warning" },
	important: { tone: "warning", title: "Important" },
	error: { tone: "danger", title: "Caution" },
};

function Callout({
	type = "info",
	title,
	children,
}: {
	type?: string;
	title?: string;
	children?: ReactNode;
}) {
	const style = calloutTones[type] ?? calloutTones.info;
	return (
		<div className="not-prose my-5 [&_p]:my-1.5 [&_code]:rounded-chip [&_code]:bg-inset [&_code]:px-1 [&_code]:font-code [&_code]:text-[0.9em]">
			<Alert tone={style.tone} title={title ?? style.title}>
				{children}
			</Alert>
		</div>
	);
}

function Steps({ children }: { children: ReactNode }) {
	return <div className="docs-steps">{children}</div>;
}

function Step({ title, children }: { title?: ReactNode; children: ReactNode }) {
	return (
		<div className="docs-step">
			{title ? <h3 className="mt-0">{title}</h3> : null}
			{children}
		</div>
	);
}

function Cards({ children }: { children: ReactNode }) {
	return (
		<div className="not-prose my-5 grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
			{children}
		</div>
	);
}

function Card({
	href,
	title,
	description,
	icon,
	children,
}: {
	href?: string;
	title: ReactNode;
	description?: ReactNode;
	icon?: ReactNode;
	children?: ReactNode;
}) {
	const body = (
		<>
			{icon ? (
				<span className="mb-3 grid size-8 place-items-center rounded-control bg-inset text-ink-2 [&_svg]:size-4">
					{icon}
				</span>
			) : null}
			<span className="block text-[15px] font-semibold text-ink">{title}</span>
			{description || children ? (
				<span className="mt-1 block text-sm leading-body text-ink-2">
					{description ?? children}
				</span>
			) : null}
		</>
	);
	const className =
		"block rounded-card border border-line bg-surface p-4 no-underline shadow-resting transition-[box-shadow,border-color] duration-fast";
	return href ? (
		<Link
			href={href}
			className={cn(className, "hover:border-line-strong hover:shadow-raised")}
		>
			{body}
		</Link>
	) : (
		<div className={className}>{body}</div>
	);
}

interface TypeEntry {
	type: ReactNode;
	description?: ReactNode;
	default?: ReactNode;
	required?: boolean;
	deprecated?: boolean;
	typeDescription?: ReactNode;
	typeDescriptionLink?: string;
}

/** Props or options as a ledger: name, type, default, then the description. */
function TypeTable({ type }: { type: Record<string, TypeEntry> }) {
	return (
		<div className="not-prose my-5 overflow-hidden rounded-card border border-line bg-surface">
			<div className="voice grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)] gap-4 border-b border-line bg-inset px-4 py-2 text-micro tracking-[0.08em] text-ink-3 uppercase max-[640px]:hidden">
				<span>Name</span>
				<span>Type</span>
				<span>Default</span>
			</div>
			<dl className="divide-y divide-line">
				{Object.entries(type).map(([name, entry]) => (
					<div
						key={name}
						className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)] gap-x-4 gap-y-1 px-4 py-3 max-[640px]:grid-cols-1"
					>
						<dt className="voice text-code text-ink">
							<span className={cn(entry.deprecated && "line-through")}>
								{name}
							</span>
							{entry.required ? (
								<span className="text-record">*</span>
							) : (
								<span className="text-ink-3">?</span>
							)}
						</dt>
						<dd className="voice min-w-0 text-code-sm break-words text-accent-ink">
							{entry.type}
						</dd>
						<dd className="voice min-w-0 text-code-sm break-words text-ink-2">
							{entry.default ?? "—"}
						</dd>
						{entry.description ? (
							<dd className="col-span-full text-sm leading-body text-ink-2 [&_code]:font-code [&_code]:text-[0.9em] [&_p]:my-0">
								{entry.description}
							</dd>
						) : null}
					</div>
				))}
			</dl>
		</div>
	);
}

/** Headings get an anchor link that shows on hover. */
function heading(Tag: "h2" | "h3" | "h4") {
	return function Heading({ id, children, ...props }: ComponentProps<"h2">) {
		if (!id) return <Tag {...props}>{children}</Tag>;
		return (
			<Tag id={id} {...props} className="group/heading scroll-mt-24">
				<a href={`#${id}`} className="no-underline text-inherit">
					{children}
					<LinkIcon
						size={14}
						aria-hidden="true"
						className="ml-2 inline align-baseline text-ink-3 opacity-0 transition-opacity group-hover/heading:opacity-100"
					/>
				</a>
			</Tag>
		);
	};
}

/**
 * The components MDX docs pages render with. `scope` keeps absolute /docs links on the version being read.
 */
export function getMdxComponents(
	scope: (href: string | undefined) => string | undefined,
): MDXComponents {
	return {
		a: ({ href, ...props }: ComponentProps<"a">) => {
			const target = scope(href) ?? href ?? "#";
			if (/^(https?:)?\/\//.test(target))
				return <a href={target} target="_blank" rel="noreferrer" {...props} />;
			return <Link href={target} {...props} />;
		},
		Link: ({ href, ...props }: ComponentProps<typeof Link>) => (
			<Link
				href={typeof href === "string" ? (scope(href) ?? href) : href}
				{...props}
			/>
		),
		h2: heading("h2"),
		h3: heading("h3"),
		h4: heading("h4"),
		pre: ({
			title,
			children,
			className,
			style,
			...props
		}: ComponentProps<"pre"> & { allowCopy?: string }) => (
			<CodeFrame
				title={title}
				allowCopy={props.allowCopy !== "false"}
				className={className}
				style={style}
			>
				{children}
			</CodeFrame>
		),
		table: (props: ComponentProps<"table">) => (
			<div className="my-5 overflow-x-auto">
				<table {...props} />
			</div>
		),
		img: ({ alt, ...props }: ComponentProps<"img">) => (
			<img
				alt={alt ?? ""}
				loading="lazy"
				className="rounded-card border border-line"
				{...props}
			/>
		),
		iframe: (props: ComponentProps<"iframe">) => (
			<iframe
				title="Embedded content"
				{...props}
				className="my-5 h-[500px] w-full rounded-card border border-line"
			/>
		),
		Callout,
		Steps,
		Step,
		Tabs,
		Tab,
		CodeBlockTabs,
		CodeBlockTabsList,
		CodeBlockTabsTrigger,
		CodeBlockTab,
		Accordion,
		Accordions,
		Card: ({ href, ...props }: ComponentProps<typeof Card>) => (
			<Card href={scope(href) ?? href} {...props} />
		),
		Cards,
		TypeTable,
		Files,
		Folder,
		File,
		HeaderLabel: ({ children }: { children: ReactNode }) => (
			<span
				data-header-label="true"
				className="voice not-prose block text-micro tracking-[0.08em] text-record uppercase select-none"
			>
				{children}
			</span>
		),
		APIMethod,
		DatabaseTable,
		AddToCursor,
		Features,
		Endpoint,
		GenerateAppleJwt,
		GenerateSecret,
		DividerText,
		Resource,
		CommunityPluginsTable,
		CommunityAdaptersTable,
	};
}
