import { llmPageProps } from "@/components/llm-page-props";
import { docsVersions, resolveVersionFromSlug } from "@/lib/docs-versions";
import type { Lang } from "@/lib/i18n";
import { i18n, isLang, prefixedLanguages } from "@/lib/i18n";
import {
	getDocsLLMsIndexUrl,
	getLLMNotFound,
	getLLMText,
} from "@/lib/llm-text";
import { createNegotiatedMarkdownResponse } from "@/lib/markdown-response";
import { getSourceFor } from "@/lib/source";

export const dynamic = "force-static";

/**
 * `/llms.mdx/<slug>` is `/docs/<slug>.md`, and `/llms.mdx/<lang>/<slug>` is `/<lang>/docs/<slug>.md` (proxy.ts
 * rewrites both). No docs folder is named after a language, so the first segment is unambiguous.
 */
function resolveLangFromSlug(slug: string[]): { lang: Lang; rest: string[] } {
	const [head, ...rest] = slug;
	if (head !== i18n.defaultLanguage && isLang(head)) return { lang: head, rest };
	return { lang: i18n.defaultLanguage, rest: slug };
}

export async function GET(
	_request: Request,
	{ params }: RouteContext<"/llms.mdx/[[...slug]]">,
) {
	const slug = (await params).slug ?? [];
	const { lang, rest } = resolveLangFromSlug(slug);
	const { version, relSlug } = resolveVersionFromSlug(rest);
	const page = getSourceFor(version.id).getPage(relSlug, {
		language: lang,
		props: llmPageProps,
	});

	if (!page) {
		const prefix = lang === i18n.defaultLanguage ? "" : `/${lang}`;
		const requestedPath = `${prefix}/docs${rest.length > 0 ? `/${rest.join("/")}` : ""}.md`;
		return createNegotiatedMarkdownResponse(getLLMNotFound(requestedPath), {
			status: 404,
		});
	}

	return createNegotiatedMarkdownResponse(await getLLMText(page, version), {
		headers: {
			Link: `<${page.url}>; rel="canonical", <${getDocsLLMsIndexUrl(version, undefined, lang)}>; rel="describedby"`,
		},
	});
}

export function generateStaticParams() {
	return [i18n.defaultLanguage, ...prefixedLanguages].flatMap((lang) =>
		docsVersions.flatMap((version) =>
			getSourceFor(version.id)
				.getPages(lang)
				.map(({ slugs }) => {
					const versioned = version.id === "latest" ? slugs : [version.id, ...slugs];
					return {
						slug: lang === i18n.defaultLanguage ? versioned : [lang, ...versioned],
					};
				}),
		),
	);
}
