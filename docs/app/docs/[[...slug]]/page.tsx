import { getBreadcrumbItems } from "fumadocs-core/breadcrumb";
import { findNeighbour } from "fumadocs-core/page-tree";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isValidElement } from "react";
import { getMdxComponents } from "@/components/docs/mdx";
import { DocsToc } from "@/components/docs/toc";
import { Prose } from "@/components/iris/prose/prose";
import type { TocHeading } from "@/components/iris/table-of-contents/table-of-contents";
import { docsVersionSources } from "@/lib/docs-version-sources";
import {
	docsVersions,
	resolveVersionFromSlug,
	scopeDocsHref,
} from "@/lib/docs-versions";
import { getMarkdownPageUrl } from "@/lib/llm-text";
import { createMetadata } from "@/lib/metadata";
import { getSourceFor } from "@/lib/source";
import { LLMCopyButton, ViewOptions } from "./page.client";

/** Plain text of a heading's rendered title (it may contain inline code). */
function textOf(node: ReactNode): string {
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(textOf).join("");
	if (isValidElement<{ children?: ReactNode }>(node))
		return textOf(node.props.children);
	return "";
}

export default async function Page({
	params,
}: {
	params: Promise<{ slug?: string[] }>;
}) {
	const { slug } = await params;
	const { version, relSlug } = resolveVersionFromSlug(slug ?? []);
	const src = getSourceFor(version.id);
	const page = src.getPage(relSlug);
	if (!page) notFound();

	const { body: MDX, toc } = await page.data.load();
	const { lastModified } = page.data;
	const tree = src.getPageTree();
	const versionSource = docsVersionSources[version.id];
	const contentRef = versionSource.commitSha ?? versionSource.editBranch;
	const githubBase = `https://github.com/entro314-labs/entro-auth/blob/${contentRef}/docs/content/docs`;
	const editUrl = `https://github.com/entro314-labs/entro-auth/edit/${versionSource.editBranch}/docs/content/docs/${page.path}`;
	const markdownUrl = getMarkdownPageUrl(page.url);
	const scope = (href: string | undefined) => scopeDocsHref(href, version);

	const crumbs = getBreadcrumbItems(page.url, tree, { includePage: false })
		.map((item) => textOf(item.name))
		.filter(Boolean);
	const headings: TocHeading[] = toc
		.filter((item) => item.depth === 2 || item.depth === 3)
		.map((item) => ({
			id: item.url.slice(1),
			text: textOf(item.title),
			level: item.depth === 2 ? 2 : 3,
		}));
	const { previous, next } = findNeighbour(tree, page.url);

	return (
		<div className="px-10 pt-10 pb-20 max-[1024px]:px-5 max-[1024px]:pt-6">
			<DocsToc headings={headings}>
				<article className="mx-auto min-w-0 max-w-[780px]">
					<header className="mb-8 border-b border-line pb-6">
						{crumbs.length > 0 ? (
							<p className="voice mb-3 text-code-sm text-ink-3">
								{crumbs.map((crumb, index) => (
									<span key={crumb}>
										{index > 0 ? (
											<span className="px-1.5 text-line-strong">/</span>
										) : null}
										{crumb}
									</span>
								))}
							</p>
						) : null}
						<h1 className="display text-[42px] max-[640px]:text-[32px]">
							{page.data.title}
						</h1>
						{page.data.description &&
						page.data.description !== page.data.title ? (
							<p className="mt-3 max-w-[60ch] text-[17px] leading-[1.55] text-ink-2">
								{page.data.description}
							</p>
						) : null}
						<div className="mt-5 flex flex-wrap items-center gap-2">
							<LLMCopyButton markdownUrl={markdownUrl} />
							<ViewOptions
								markdownUrl={markdownUrl}
								githubUrl={`${githubBase}/${page.path}`}
							/>
						</div>
					</header>
					<Prose className="docs-prose">
						<MDX components={getMdxComponents(scope)} />
					</Prose>
					<footer className="mt-14 grid gap-6">
						<div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm text-ink-2">
							<a
								href={editUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-1.5 text-ink-2 no-underline hover:text-ink"
							>
								<Pencil size={14} aria-hidden="true" />
								Edit this page on GitHub
							</a>
							{lastModified ? (
								<span className="voice text-code-sm text-ink-3">
									Updated {lastModified.toISOString().slice(0, 10)}
								</span>
							) : null}
						</div>
						<nav
							aria-label="Previous and next page"
							className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1"
						>
							{previous ? (
								<Link
									href={previous.url}
									className="group rounded-card border border-line bg-surface p-4 no-underline hover:border-line-strong"
								>
									<span className="voice flex items-center gap-1.5 text-code-sm text-ink-3">
										<ArrowLeft size={13} aria-hidden="true" />
										Previous
									</span>
									<span className="mt-1 block text-[15px] font-medium text-ink group-hover:text-accent-ink">
										{previous.name}
									</span>
								</Link>
							) : (
								<span />
							)}
							{next ? (
								<Link
									href={next.url}
									className="group rounded-card border border-line bg-surface p-4 text-right no-underline hover:border-line-strong"
								>
									<span className="voice flex items-center justify-end gap-1.5 text-code-sm text-ink-3">
										Next
										<ArrowRight size={13} aria-hidden="true" />
									</span>
									<span className="mt-1 block text-[15px] font-medium text-ink group-hover:text-accent-ink">
										{next.name}
									</span>
								</Link>
							) : null}
						</nav>
					</footer>
				</article>
			</DocsToc>
		</div>
	);
}

export async function generateStaticParams() {
	return docsVersions.flatMap((v) => {
		const src = getSourceFor(v.id);
		return src.generateParams().map((p) => ({
			slug: v.id !== "latest" ? [v.id, ...(p.slug ?? [])] : p.slug,
		}));
	});
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug?: string[] }>;
}) {
	const { slug } = await params;
	const { version, relSlug } = resolveVersionFromSlug(slug ?? []);
	const src = getSourceFor(version.id);
	const page = src.getPage(relSlug);
	if (!page) return notFound();

	const title =
		version.id !== "latest"
			? `${version.label} - ${page.data.title}`
			: page.data.title;

	const [section] = getBreadcrumbItems(page.url, src.getPageTree());
	const ogSearchParams = new URLSearchParams();
	ogSearchParams.set("heading", page.data.title);
	if (typeof section?.name === "string") {
		ogSearchParams.set("section", section.name);
	}
	if (version.id !== "latest") ogSearchParams.set("version", version.label);

	const ogUrl = `/api/og?${ogSearchParams.toString()}`;

	return createMetadata({
		title,
		description: page.data.description,
		alternates: {
			canonical: page.url,
			types: {
				"text/markdown": getMarkdownPageUrl(page.url),
			},
		},
		openGraph: {
			title,
			description: page.data.description,
			type: "article",
			images: [
				{
					url: ogUrl,
					width: 1200,
					height: 630,
					alt: title,
				},
			],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description: page.data.description,
			images: [ogUrl],
		},
	});
}
