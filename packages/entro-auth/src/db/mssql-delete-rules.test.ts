import { describe, expect, it } from "vitest";
import { resolveMssqlDeleteRules } from "./mssql-delete-rules";

/**
 * SQL Server error 1785: a foreign key "may cause cycles or multiple cascade
 * paths".
 *
 * @see https://learn.microsoft.com/en-us/sql/relational-databases/tables/create-foreign-key-relationships
 */
describe("resolveMssqlDeleteRules", () => {
	it("keeps the first path to a table and gives a second one NO ACTION", () => {
		expect(
			resolveMssqlDeleteRules(
				[],
				[
					{ child: "client", parent: "user", onDelete: "cascade" },
					{ child: "token", parent: "client", onDelete: "cascade" },
					{ child: "token", parent: "user", onDelete: "cascade" },
				],
			),
		).toEqual(["cascade", "cascade", "no action"]);
	});

	it("counts set null as a cascading path", () => {
		expect(
			resolveMssqlDeleteRules(
				[],
				[
					{ child: "session", parent: "user", onDelete: "cascade" },
					{ child: "token", parent: "user", onDelete: "cascade" },
					{ child: "token", parent: "session", onDelete: "set null" },
				],
			),
		).toEqual(["cascade", "cascade", "no action"]);
	});

	it("gives a key that closes a cycle NO ACTION", () => {
		expect(
			resolveMssqlDeleteRules(
				[],
				[
					{ child: "b", parent: "a", onDelete: "cascade" },
					{ child: "c", parent: "b", onDelete: "cascade" },
					{ child: "a", parent: "c", onDelete: "cascade" },
					{ child: "node", parent: "node", onDelete: "set null" },
				],
			),
		).toEqual(["cascade", "cascade", "no action", "no action"]);
	});

	it("catches a second path below the new key", () => {
		// user -> grant already exists; user -> agent -> grant would be a second.
		expect(
			resolveMssqlDeleteRules(
				[],
				[
					{ child: "grant", parent: "user", onDelete: "cascade" },
					{ child: "grant", parent: "agent", onDelete: "cascade" },
					{ child: "agent", parent: "user", onDelete: "cascade" },
				],
			),
		).toEqual(["cascade", "cascade", "no action"]);
	});

	it("starts from the keys the database already holds", () => {
		expect(
			resolveMssqlDeleteRules(
				[
					{ child: "session", parent: "user", onDelete: "cascade" },
					{ child: "client", parent: "user", onDelete: "no action" },
				],
				[
					{ child: "token", parent: "session", onDelete: "cascade" },
					{ child: "token", parent: "user", onDelete: "cascade" },
					{ child: "token", parent: "client", onDelete: "cascade" },
				],
			),
		).toEqual(["cascade", "no action", "cascade"]);
	});

	it("leaves keys without a cascading action as declared", () => {
		expect(
			resolveMssqlDeleteRules(
				[{ child: "token", parent: "user", onDelete: "cascade" }],
				[
					{ child: "token", parent: "user", onDelete: "no action" },
					{ child: "token", parent: "user", onDelete: "restrict" },
				],
			),
		).toEqual(["no action", "restrict"]);
	});
});
