import { describe, expect, it } from "vitest";
import { buildSAMLRedirectUrl } from "./saml-pipeline";

describe("buildSAMLRedirectUrl", () => {
	it("adds the parameters to a relative address and keeps it relative", () => {
		expect(buildSAMLRedirectUrl("/login?a=1#top", { error: "x" })).toBe(
			"/login?a=1&error=x#top",
		);
	});

	/**
	 * @see https://url.spec.whatwg.org/#path-state
	 * @see https://cwe.mitre.org/data/definitions/601.html
	 */
	it("never returns a relative address that starts with two slashes", () => {
		for (const input of [
			"/..//evil.example.com/",
			"/.//evil.example.com/",
			"/x/..//evil.example.com/",
			"/%2e%2e//evil.example.com/",
		]) {
			const built = buildSAMLRedirectUrl(input, { error: "x" });
			expect(built.startsWith("//")).toBe(false);
			expect(built).toBe("/evil.example.com/?error=x");
		}
	});
});
