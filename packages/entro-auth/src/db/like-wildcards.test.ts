import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";
import type { User } from "../types";

/**
 * `contains`, `starts_with` and `ends_with` take a value, not a pattern: `%`,
 * `_` and `\` in it are characters to find, not LIKE wildcards.
 *
 * @see https://cwe.mitre.org/data/definitions/943.html
 */
describe.each(["sqlite", "postgres", "mysql"] as const)(
	"LIKE wildcards in a filter value on %s",
	(testWith) => {
		async function seed(names: string[]) {
			const { auth } = await getTestInstance(undefined, { testWith });
			const { adapter } = await auth.$context;
			const ids = new Map<string, string>();
			for (const [index, name] of names.entries()) {
				const user = await adapter.create<User>({
					model: "user",
					data: {
						name,
						email: `wildcard-${index}@example.com`,
						emailVerified: true,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
				});
				ids.set(name, user.id);
			}
			const find = async (
				value: string,
				operator: "contains" | "starts_with" | "ends_with",
				mode?: "insensitive",
			) => {
				const rows = await adapter.findMany<User>({
					model: "user",
					where: [
						{ field: "email", value: "wildcard-", operator: "starts_with" },
						{ field: "name", value, operator, ...(mode ? { mode } : {}) },
					],
				});
				return rows.map((row) => row.name).sort();
			};
			return { find };
		}

		it("finds them as characters", async () => {
			const literal = "a_b%c\\d";
			// Each of the others matches a query below only when `%`, `_` or `\`
			// works as a wildcard or an escape.
			const { find } = await seed([
				literal,
				"aXbYc\\d",
				"aXbz",
				"noise c\\d",
				"plain d",
			]);

			expect(await find("_b%c", "contains")).toEqual([literal]);
			expect(await find("a_b", "starts_with")).toEqual([literal]);
			expect(await find("%c\\d", "ends_with")).toEqual([literal]);
			expect(await find("b%c\\", "contains")).toEqual([literal]);
		});

		it("finds them as characters when case is ignored", async () => {
			const literal = "Lk_A_B%C";
			const { find } = await seed([literal, "lkXaXbYc", "LK_aXbz", "lkXaYb%c"]);

			expect(await find("k_a_b%c", "contains", "insensitive")).toEqual([
				literal,
			]);
			expect(await find("lk_a_b", "starts_with", "insensitive")).toEqual([
				literal,
			]);
			expect(await find("_a_b%c", "ends_with", "insensitive")).toEqual([
				literal,
			]);
		});
	},
);
