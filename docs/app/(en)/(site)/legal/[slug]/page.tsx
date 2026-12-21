import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert } from "@/components/iris/alert/alert";
import { Prose } from "@/components/iris/prose/prose";
import { Link } from "@/components/locale-link";
import { getDictionary } from "@/lib/dictionaries";
import type { LangParams } from "@/lib/i18n";
import { getAlternates, i18n, resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";
import { legal } from "@/lib/source";

const order = ["privacy", "terms", "dpa"];

function pages() {
	return legal
		.getPages()
		.toSorted(
			(a, b) =>
				order.indexOf(a.slugs[0] ?? "") - order.indexOf(b.slugs[0] ?? ""),
		);
}

/**
 * A legal document. The documents are English in every language until a reviewed translation exists; the
 * other languages translate the page around them and say so above the text. Every language shows that the
 * documents are a draft until a lawyer has reviewed them.
 */
export default async function LegalPage({
	params,
}: {
	params: Promise<LangParams & { slug: string }>;
}) {
	const { slug, lang: langParam } = await params;
	const lang = resolveLang(langParam);
	const t = getDictionary(lang).legal;
	const page = legal.getPage([slug]);
	if (!page) notFound();
	const MDX = page.data.body;
	return (
		<div className="mx-auto grid max-w-[1120px] grid-cols-[220px_1fr] gap-16 px-8 pt-16 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-8 max-[900px]:px-5 max-[900px]:pt-10">
			<nav
				aria-label={t.title}
				className="self-start min-[901px]:sticky min-[901px]:top-24"
			>
				<p className="voice mb-3 text-micro tracking-[0.1em] text-ink-3 uppercase">
					{t.title}
				</p>
				<ol className="grid">
					{pages().map((item, index) => {
						const current = item.url === page.url;
						return (
							<li key={item.url} className="border-b border-line">
								<Link
									href={item.url}
									aria-current={current ? "page" : undefined}
									className={`flex items-baseline gap-3 py-2.5 text-sm no-underline ${current ? "font-medium text-ink" : "text-ink-2 hover:text-ink"}`}
								>
									<span className="voice text-code-sm text-record">
										{String(index + 1).padStart(2, "0")}
									</span>
									{item.data.title}
								</Link>
							</li>
						);
					})}
				</ol>
			</nav>
			<article className="min-w-0 max-w-[72ch]">
				<h1
					lang="en"
					className="display mb-8 text-[44px] max-[900px]:text-[34px]"
				>
					{page.data.title}
				</h1>
				<Alert tone="warning" className="mb-8" title={t.draft} />
				{lang === i18n.defaultLanguage ? null : (
					<Alert tone="info" className="mb-8" title={t.englishOnly} />
				)}
				<Prose lang="en">
					<MDX />
				</Prose>
			</article>
		</div>
	);
}

export function generateStaticParams() {
	return legal.getPages().map((page) => ({ slug: page.slugs[0] }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<LangParams & { slug: string }>;
}): Promise<Metadata> {
	const { slug, lang } = await params;
	const page = legal.getPage([slug]);
	if (!page) notFound();
	// The documents are English in every language, so every copy names the English page as canonical.
	return createMetadata({
		title: page.data.title,
		description: page.data.description,
		alternates: getAlternates(`/legal/${slug}`, resolveLang(lang), [
			i18n.defaultLanguage,
		]),
	});
}
