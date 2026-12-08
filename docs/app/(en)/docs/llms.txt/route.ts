import { latestVersion } from "@/lib/docs-versions";
import type { LangParams } from "@/lib/i18n";
import { resolveLang } from "@/lib/i18n";
import { getDocsLLMsIndexUrl, getLLMsIndex } from "@/lib/llm-text";
import { createMarkdownResponse } from "@/lib/markdown-response";
import { getSourceFor } from "@/lib/source";

export const dynamic = "force-static";

/** The docs index for assistants; under a language prefix it lists that language's translated pages. */
export async function GET(
	_request: Request,
	// English routes are static, so Next.js passes no params.
	{ params }: { params?: Promise<LangParams> },
) {
	const lang = resolveLang((await params)?.lang);
	return createMarkdownResponse(
		getLLMsIndex(getSourceFor(latestVersion.id), latestVersion, lang),
		{
			headers: {
				Link: `<${getDocsLLMsIndexUrl(latestVersion, undefined, lang)}>; rel="canonical"`,
			},
		},
	);
}
