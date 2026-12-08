import { isMarkdownPreferred, rewritePath } from "fumadocs-core/negotiation";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { i18n, splitLangPath } from "@/lib/i18n";

const { rewrite: rewriteMarkdownPath } = rewritePath(
	"/docs{/*path}.md{x}",
	"/llms.mdx{/*path}",
);
const { rewrite: rewriteDocsPath } = rewritePath(
	"/docs/*path",
	"/llms.mdx/*path",
);

function createRewriteUrl(request: NextRequest, pathname: string) {
	const url = request.nextUrl.clone();
	url.pathname = pathname;
	return url;
}

/**
 * Serves docs pages as Markdown: `/docs/<page>.md`, or `/docs/<page>` for a client that prefers Markdown, is
 * `/llms.mdx/<page>`. Under a language prefix (`/el/docs/<page>.md`) the language moves into the Markdown
 * route (`/llms.mdx/el/<page>`). Pages themselves are not rewritten: each language has its own routes.
 */
export function proxy(request: NextRequest) {
	const { lang, path } = splitLangPath(request.nextUrl.pathname);
	const withLang = (rewritten: string) =>
		lang === i18n.defaultLanguage
			? rewritten
			: rewritten.replace(/^\/llms\.mdx/, `/llms.mdx/${lang}`);

	const markdownPath = rewriteMarkdownPath(path);
	if (markdownPath) {
		return NextResponse.rewrite(
			createRewriteUrl(request, withLang(markdownPath)),
		);
	}

	if (!path.endsWith(".txt") && isMarkdownPreferred(request)) {
		const rewrittenPath = rewriteDocsPath(path);
		if (rewrittenPath) {
			return NextResponse.rewrite(
				createRewriteUrl(request, withLang(rewrittenPath)),
			);
		}
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/docs/:path*", "/el/docs/:path*", "/pl/docs/:path*"],
};
