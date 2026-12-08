import { describe, expect, it } from "vitest";
import { docsVersions } from "./docs-versions";
import {
	getLegacyMarkdownTarget,
	getLLMNotFound,
	getLLMsIndexTitle,
	getMarkdownPageUrl,
	getRootLLMsIndex,
	apiMethodMarkdown,
} from "./llm-text";

describe("LLM routes", () => {
	it("uses the Entro Auth product identity for latest docs", () => {
		expect(getLLMsIndexTitle()).toBe("Entro Auth Documentation");
	});

	it("keeps the root index focused on discovery", () => {
		const content = getRootLLMsIndex(docsVersions);

		expect(content).toContain("https://auth.entro314.com/docs/llms.txt");
		// One version: no index of an older or a beta line is advertised.
		expect(content).not.toMatch(/\/docs\/[^/]+\/llms\.txt/);
		expect(content).toContain("https://mcp.auth.entro314.com/mcp");
		expect(content).not.toContain("/llms.txt/docs/");
		expect(content).toContain("https://auth.entro314.com/el/docs/llms.txt");
		expect(content).toContain("https://auth.entro314.com/pl/docs/llms.txt");
	});

	it("maps documentation pages to Markdown endpoints", () => {
		expect(getMarkdownPageUrl("/docs/introduction")).toBe(
			"/docs/introduction.md",
		);
		expect(getMarkdownPageUrl("/docs/plugins/oauth?tab=server#usage")).toBe(
			"/docs/plugins/oauth.md?tab=server#usage",
		);
		expect(getMarkdownPageUrl("/docs/foo(bar)/")).toBe("/docs/foo(bar).md");
		expect(
			getMarkdownPageUrl(
				"/docs/introduction",
				new URL("https://auth.entro314.com"),
			),
		).toBe("https://auth.entro314.com/docs/introduction.md");
		expect(getMarkdownPageUrl("/llms.txt")).toBe("/llms.txt");
		expect(getMarkdownPageUrl("/el/docs/introduction")).toBe(
			"/el/docs/introduction.md",
		);
		expect(getMarkdownPageUrl("/pl/pricing")).toBe("/pl/pricing");
	});

	it("redirects legacy Markdown paths to canonical endpoints", () => {
		expect(getLegacyMarkdownTarget(["docs", "introduction"])).toBe(
			"/docs/introduction.md",
		);
		expect(getLegacyMarkdownTarget(["docs", "introduction.md"])).toBe(
			"/docs/introduction.md",
		);
		expect(getLegacyMarkdownTarget(["1.6", "plugins", "scim"])).toBe(
			"/docs/1.6/plugins/scim.md",
		);
		// Not a version of this fork, so not the index of one.
		expect(getLegacyMarkdownTarget(["1.6"])).toBeNull();
		expect(getLegacyMarkdownTarget(["beta", "plugins", "scim"])).toBe(
			"/docs/beta/plugins/scim.md",
		);
		expect(getLegacyMarkdownTarget(["docs", "introduction.txt"])).toBeNull();
	});

	it("renders the Markdown form of an API method with all endpoint metadata", () => {
		const markdown = apiMethodMarkdown(
			{
				path: "/admin/list-users",
				method: "GET",
				requireHeaders: true,
				headersComment: "Forward the request headers.",
				resultVariable: "users",
			},
			`\`\`\`ts
type listUsers = {
  limit?: number = 100
}
\`\`\``,
		);

		expect(markdown).toContain("**Endpoint:** `GET /admin/list-users`");
		expect(markdown).toContain("const { data: users, error } =");
		expect(markdown).toContain("const users = await auth.api.listUsers");
		expect(markdown).toContain("Forward the request headers.");
		expect(markdown).not.toContain("<APIMethod");
	});

	it("omits unavailable API method examples", () => {
		const markdown = apiMethodMarkdown(
			{
				path: "/api-key/verify",
				method: "POST",
				isServerOnly: true,
			},
			`\`\`\`ts
type verifyApiKey = {
  key: string = "secret"
}
\`\`\``,
		);

		expect(markdown).not.toContain("### Client Side");
		expect(markdown).toContain("### Server Side");
	});

	it("renders PATCH API methods", () => {
		const markdown = apiMethodMarkdown(
			{
				path: "/scim/v2/Users/:id",
				method: "PATCH",
			},
			`\`\`\`ts
type patchUser = {
  id: string = "user-id"
}
\`\`\``,
		);

		expect(markdown).toContain("**Endpoint:** `PATCH /scim/v2/Users/:id`");
	});

	it("supports explicit boolean props", () => {
		const children = `\`\`\`ts
type getSession = {
}
\`\`\``;
		const withSession = apiMethodMarkdown(
			{
				path: "/get-session",
				requireSession: true,
			},
			children,
		);
		const withoutSession = apiMethodMarkdown(
			{
				path: "/get-session",
				requireSession: false,
			},
			children,
		);

		expect(withSession).toContain("This endpoint requires session cookies.");
		expect(withoutSession).not.toContain(
			"This endpoint requires session cookies.",
		);
	});

	it("preserves endpoint metadata when the type definition is invalid", () => {
		const markdown = apiMethodMarkdown(
			{
				path: "/admin/list-users",
				method: "GET",
				note: "Requires administrator access.",
			},
			`\`\`\`ts
interface ListUsers {}
\`\`\``,
		);

		expect(markdown).toContain("**Endpoint:** `GET /admin/list-users`");
		expect(markdown).toContain("> **Note:** Requires administrator access.");
		expect(markdown).toContain("interface ListUsers {}");
		expect(markdown).not.toContain("### Client Side");
	});

	it("returns a useful Markdown not-found response", () => {
		const content = getLLMNotFound("/docs/missing.md");

		expect(content).toContain("# Documentation Page Not Found");
		expect(content).toContain("/docs/missing.md");
		expect(content).toContain("https://auth.entro314.com/docs/llms.txt");
	});
});
