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
				latestVersion,
				"el",
			),
		).toBe(
			'[/docs/plugins/scim](/el/docs/plugins/scim "See [setup](/docs/plugins/scim)")',
		);
	});

	it("preserves links in code examples", () => {
		const content =
			'Use `[Username](/docs/plugins/username)` as shown below.\n\n```mdx\n<Link href="/docs/introduction" />\n```';

		expect(scopeMarkdownLinks(content, latestVersion)).toBe(content);
	});

	it("keeps the links of a translated page in its language", () => {
		const content =
			'Ξεκινήστε από την [εγκατάσταση](/docs/installation#usage).\n\n[intro]: /docs/introduction\n\n<Card href="/docs/basic-usage" />\n\n[GitHub](https://github.com) [llms](/llms.txt) [top](#top)';

		expect(scopeMarkdownLinks(content, latestVersion, "el")).toBe(
			'Ξεκινήστε από την [εγκατάσταση](/el/docs/installation#usage).\n\n[intro]: /el/docs/introduction\n\n<Card href="/el/docs/basic-usage" />\n\n[GitHub](https://github.com) [llms](/llms.txt) [top](#top)',
		);
	});

	it("leaves code untouched on translated pages", () => {
		const content =
			'Użyj `[Username](/docs/plugins/username)`.\n\n```mdx\n<Link href="/docs/introduction" />\n```';

		expect(scopeMarkdownLinks(content, latestVersion, "pl")).toBe(content);
	});
});
