import { describe, expect, it } from "vitest";
import { searchIndexSource } from "./search-index";

describe("search index per language", () => {
	it("loads the exported file of the page's language in production", () => {
		expect(searchIndexSource("el", true)).toEqual({
			from: "/_next/static/search-index.el.json",
		});
		expect(searchIndexSource("en", true)).toEqual({
			from: "/_next/static/search-index.en.json",
		});
	});

	it("filters the development route by language", () => {
		expect(searchIndexSource("pl", false)).toEqual({
			from: "/search-index.json",
			locale: "pl",
		});
	});
});
