import { describe, expect, it } from "vitest";
import { latestVersion } from "./docs-versions";
import { scopeMarkdownLinks } from "./markdown-links";

describe("versioned Markdown links", () => {
	it("leaves the links of the one version this fork documents as they are", () => {
		const content =
			'[Username](/docs/plugins/username)\n\n[intro]: /docs/introduction\n\n<Card href="/docs/introduction" />';

		expect(scopeMarkdownLinks(content, latestVersion)).toBe(content);
	});

	it("scopes only the destination when the label and title repeat the URL", () => {
		expect(
			scopeMarkdownLinks(
				'[/docs/plugins/scim](/docs/plugins/scim "See [setup](/docs/plugins/scim)")',
				version16,
			),
		).toBe(
			'[/docs/plugins/scim](/docs/1.6/plugins/scim "See [setup](/docs/plugins/scim)")',
		);
	});

	it("preserves links in code examples", () => {
		const content =
			'Use `[Username](/docs/plugins/username)` as shown below.\n\n```mdx\n<Link href="/docs/introduction" />\n```';

		expect(scopeMarkdownLinks(content, latestVersion)).toBe(content);
	});
});
