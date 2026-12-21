import { getBreadcrumbItems } from "fumadocs-core/breadcrumb";
import { findNeighbour } from "fumadocs-core/page-tree";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isValidElement } from "react";
import { getMdxComponents } from "@/components/docs/mdx";
import { DocsToc } from "@/components/docs/toc";
import { Alert } from "@/components/iris/alert/alert";
import { Prose } from "@/components/iris/prose/prose";
import type { TocHeading } from "@/components/iris/table-of-contents/table-of-contents";
import { JsonLd } from "@/components/json-ld";
import { Link } from "@/components/locale-link";
import { format, getDictionary } from "@/lib/dictionaries";
import { docsVersionSources } from "@/lib/docs-version-sources";
import {
	docsVersions,
	resolveVersionFromSlug,
	scopeDocsHref,
} from "@/lib/docs-versions";
import type { Lang, LangParams } from "@/lib/i18n";
import {
	getAlternates,
	i18n,
	isFallbackPage,
	languageInfo,
	resolveLang,
	siteOrigin,
	splitLangPath,
} from "@/lib/i18n";
import { getMarkdownPageUrl } from "@/lib/llm-text";
import { createMetadata } from "@/lib/metadata";
import { getSourceFor } from "@/lib/source";
import { docsGraph } from "@/lib/structured-data";
import { LLMCopyButton, ViewOptions } from "./page.client";

type DocsParams = Promise<LangParams & { slug?: string[] }>;

/** The page a route shows, in the route's language (the English file when it is not translated). */
async function resolvePage(params: DocsParams) {
	const { slug, lang: langParam } = await params;
	const lang = resolveLang(langParam);
	const { version, relSlug } = resolveVersionFromSlug(slug ?? []);
	const src = getSourceFor(version.id);
	const page = src.getPage(relSlug, lang);
	return { lang, version, relSlug, src, page };
}

/** The languages a page is written in: English, and every language with its own file. */
function translatedLanguages(
	src: ReturnType<typeof getSourceFor>,
	relSlug: string[],
): Lang[] {
	return i18n.languages.filter((lang) => {
		const page = src.getPage(relSlug, lang);
		return page !== undefined && !isFallbackPage(page.path, lang);
	});
}

type DocsPage = NonNullable<Awaited<ReturnType<typeof resolvePage>>["page"]>;

/** Under this length a page's own description is a label ("Passkey"), not a sentence for a search result. */
const MIN_DESCRIPTION_LENGTH = 50;
/** About what a search result shows of a description. */
const MAX_DESCRIPTION_LENGTH = 155;

/**
 * The description for search results and link previews. A page's own description is used when it is a
 * sentence. A label ("GitHub provider setup and usage.") is followed by the opening paragraph of the page,
 * so pages that open with the same words still differ; a description that only repeats the title is left
 * out. The result is cut at a sentence or a word.
 */
async function metaDescription(page: DocsPage): Promise<string | undefined> {
	const own = page.data.description?.trim();
	if (own && own.length >= MIN_DESCRIPTION_LENGTH) return own;
	const { contents } = await page.data.structuredData();
	const opening = contents
		// Inline code and bold text arrive with their Markdown marks, which a search result would show as they are.
		.map((block) =>
			block.content
				.replace(/`|\*\*/g, "")
				.replace(/\s+/g, " ")
				.trim(),
		)
		.find((text) => text.length >= MIN_DESCRIPTION_LENGTH);
	if (!opening) return own;
	const label =
		own && own !== page.data.title
			? `${/[.!?]$/.test(own) ? own : `${own}.`} `
			: "";
	const text = `${label}${opening}`;
	if (text.length <= MAX_DESCRIPTION_LENGTH) return text;
	const cut = text.slice(0, MAX_DESCRIPTION_LENGTH);
	const sentenceEnd = cut.lastIndexOf(". ");
	if (sentenceEnd >= MIN_DESCRIPTION_LENGTH)
		return cut.slice(0, sentenceEnd + 1);
	return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

/** Plain text of a heading's rendered title (it may contain inline code). */
function textOf(node: ReactNode): string {
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(textOf).join("");
	if (isValidElement<{ children?: ReactNode }>(node))
		return textOf(node.props.children);
	return "";
}

export default async function Page({ params }: { params: DocsParams }) {
	const { lang, version, relSlug, src, page } = await resolvePage(params);
	if (!page) notFound();
	const t = getDictionary(lang).docs;
	const fallback = isFallbackPage(page.path, lang);
	const englishUrl = splitLangPath(page.url).path;

	const { body: MDX, toc } = await page.data.load();
	const { lastModified } = page.data;
	const tree = src.getPageTree(lang);
	const versionSource = docsVersionSources[version.id];
	const contentRef = versionSource.commitSha ?? versionSource.editBranch;
	const githubBase = `https://github.com/entro314-labs/entro-auth/blob/${contentRef}/docs/content/docs`;
	const editUrl = `https://github.com/entro314-labs/entro-auth/edit/${versionSource.editBranch}/docs/content/docs/${page.path}`;
	const markdownUrl = getMarkdownPageUrl(page.url);
	// A translated page is edited in its own file (`page.path` is `introduction.el.mdx`); a fallback in the English one.
	const scope = (href: string | undefined) =>
		scopeDocsHref(href, version, lang);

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

	// A page shown in English under another language is a copy of the English page, which carries the data.
	const structuredData = fallback
		? null
		: docsGraph({
				url: getAlternates(englishUrl, lang, translatedLanguages(src, relSlug))
					.canonical,
				title: page.data.title,
				description: await metaDescription(page),
				lang,
				modified: lastModified,
				// The steps of the trail above the title that are pages, then this page.
				crumbs: getBreadcrumbItems(page.url, tree, {
					includePage: true,
				}).flatMap((item) =>
					item.url
						? [{ name: textOf(item.name), url: `${siteOrigin}${item.url}` }]
						: [],
				),
			});

	return (
		<div className="px-10 pt-10 pb-20 max-[1024px]:px-5 max-[1024px]:pt-6">
			{structuredData ? <JsonLd data={structuredData} /> : null}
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
						{fallback ? (
							<Alert tone="info" className="mt-5" title={t.fallback.title}>
								{t.fallback.body}{" "}
								<Link href={englishUrl} hrefLang="en">
									{t.fallback.link}
								</Link>
							</Alert>
						) : null}
						<div className="mt-5 flex flex-wrap items-center gap-2">
							<LLMCopyButton markdownUrl={markdownUrl} />
							<ViewOptions
								markdownUrl={markdownUrl}
								githubUrl={`${githubBase}/${page.path}`}
							/>
						</div>
					</header>
					<Prose
						className="docs-prose"
						lang={fallback ? languageInfo.en.tag : undefined}
					>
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
								{t.edit}
							</a>
							{lastModified ? (
								<span className="voice text-code-sm text-ink-3">
									{format(t.updated, {
										date: lastModified.toISOString().slice(0, 10),
									})}
								</span>
							) : null}
						</div>
						<nav
							aria-label={t.pagination}
							className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1"
						>
							{previous ? (
								<Link
									href={previous.url}
									className="group rounded-card border border-line bg-surface p-4 no-underline hover:border-line-strong"
								>
									<span className="voice flex items-center gap-1.5 text-code-sm text-ink-3">
										<ArrowLeft size={13} aria-hidden="true" />
										{t.previous}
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
										{t.next}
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

/**
 * Every page of every version in the route's language. Under a language prefix that is every English page
 * too: the untranslated ones are served in English with a notice.
 */
export async function generateStaticParams({
	params,
}: {
	params: LangParams & { slug?: string[] };
}) {
	const lang = resolveLang(params.lang);
	return docsVersions.flatMap((v) =>
		getSourceFor(v.id)
			.getPages(lang)
			.map((page) => ({
				slug: v.id !== "latest" ? [v.id, ...page.slugs] : page.slugs,
			})),
	);
}

export async function generateMetadata({ params }: { params: DocsParams }) {
	const { lang, version, relSlug, src, page } = await resolvePage(params);
	if (!page) return notFound();
	const alternates = getAlternates(
		splitLangPath(page.url).path,
		lang,
		translatedLanguages(src, relSlug),
	);

	const title =
		version.id !== "latest"
			? `${version.label} - ${page.data.title}`
			: page.data.title;

	const [section] = getBreadcrumbItems(page.url, src.getPageTree(lang));
	const ogSearchParams = new URLSearchParams();
	ogSearchParams.set("heading", page.data.title);
	if (typeof section?.name === "string") {
		ogSearchParams.set("section", section.name);
	}
	if (version.id !== "latest") ogSearchParams.set("version", version.label);

	const ogUrl = `/api/og?${ogSearchParams.toString()}`;
	const description = await metaDescription(page);

	return createMetadata({
		title,
		description,
		alternates: {
			...alternates,
			types: {
				"text/markdown": getMarkdownPageUrl(page.url),
			},
		},
		openGraph: {
			title,
			description,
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
			description,
			images: [ogUrl],
		},
	});
}
