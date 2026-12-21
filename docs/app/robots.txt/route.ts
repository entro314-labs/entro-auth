import { siteOrigin } from "@/lib/i18n";

export const dynamic = "force-static";

/**
 * Crawlers that only collect text to train models. Search engines and the crawlers that fetch pages to
 * answer a question (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Googlebot,
 * Bingbot) are not listed, so they read the whole site.
 */
const trainingCrawlers = [
	"GPTBot",
	"ClaudeBot",
	"CCBot",
	"Google-Extended",
	"Applebot-Extended",
	"Bytespider",
	"Meta-ExternalAgent",
];

/** robots.txt: everything may be crawled for search and for AI answers, nothing for model training. */
export function GET() {
	const lines = [
		"User-agent: *",
		"Content-Signal: search=yes, ai-input=yes, ai-train=no",
		"Allow: /",
		"",
		...trainingCrawlers.flatMap((crawler) => [
			`User-agent: ${crawler}`,
			"Disallow: /",
			"",
		]),
		`Sitemap: ${siteOrigin}/sitemap.xml`,
		"",
	];
	return new Response(lines.join("\n"), {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
}
