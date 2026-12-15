import { describe, expect, it } from "vitest";
import { i18n } from "@/lib/i18n";
import { dictionaries, format, plural } from "./index";

/**
 * The shape of a dictionary: every key path, with array lengths, and the type of every leaf. Placeholders are part
 * of a string's shape, so a translation cannot drop or rename `{url}`.
 */
function shape(value: unknown, path = ""): string[] {
	if (Array.isArray(value))
		return [
			`${path}[length=${value.length}]`,
			...value.flatMap((item, index) => shape(item, `${path}[${index}]`)),
		];
	if (value !== null && typeof value === "object")
		return Object.entries(value)
			.toSorted(([a], [b]) => a.localeCompare(b))
			.flatMap(([key, item]) => shape(item, path ? `${path}.${key}` : key));
	if (typeof value === "string") {
		const placeholders = [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
		return [`${path}:string{${placeholders.toSorted().join(",")}}`];
	}
	return [`${path}:${value === null ? "null" : typeof value}`];
}

/** Plural phrases may have more forms in one language than in another (Polish has few and many). */
function withoutPluralForms(paths: string[]): string[] {
	return paths.filter((path) => !/\.(zero|one|two|few|many):string/.test(path));
}

describe("site dictionaries", () => {
	const english = withoutPluralForms(shape(dictionaries.en));

	for (const lang of i18n.languages) {
		it(`${lang} has every English key, and no other`, () => {
			expect(withoutPluralForms(shape(dictionaries[lang]))).toEqual(english);
		});

		it(`${lang} has no empty strings`, () => {
			const empty: string[] = [];
			const visit = (value: unknown, path: string) => {
				if (typeof value === "string" && value.trim() === "") empty.push(path);
				else if (value !== null && typeof value === "object")
					for (const [key, item] of Object.entries(value))
						visit(item, `${path}.${key}`);
			};
			visit(dictionaries[lang], lang);
			// `consentAfter` is the punctuation after a link and may be empty in a language that needs none.
			expect(empty.filter((path) => !path.endsWith(".consentAfter"))).toEqual(
				[],
			);
		});

		it(`${lang} keeps the plan slots in order`, () => {
			expect(dictionaries[lang].pricing.plans.map((plan) => plan.id)).toEqual([
				"plan-1",
				"plan-2",
				"enterprise",
			]);
		});
	}

	it("fills placeholders and plural forms", () => {
		expect(format("Updated {date}", { date: "2026-12-08" })).toBe(
			"Updated 2026-12-08",
		);
		expect(format("{missing} stays", {})).toBe("{missing} stays");
		const forms = {
			one: "{count} wpis",
			few: "{count} wpisy",
			many: "{count} wpisów",
			other: "{count} wpisu",
		};
		expect(plural("pl", 1, forms)).toBe("1 wpis");
		expect(plural("pl", 3, forms)).toBe("3 wpisy");
		expect(plural("pl", 5, forms)).toBe("5 wpisów");
		expect(
			plural("en", 2, { one: "{count} post", other: "{count} posts" }),
		).toBe("2 posts");
	});
});
