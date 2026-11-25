import { DatabaseSync } from "node:sqlite";
import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import type { CompiledQuery, Dialect, QueryResult } from "kysely";
import {
	PostgresAdapter,
	PostgresIntrospector,
	PostgresQueryCompiler,
} from "kysely";
import { describe, expect, it } from "vitest";
import { getMigrations } from "./get-migration";

/**
 * A project that keeps one schema file and applies it on every deploy needs
 * statements that can be run again: `IF NOT EXISTS` on every table, column
 * and index. PostgreSQL has all three; the others have no
 * `ADD COLUMN IF NOT EXISTS`, so the option is PostgreSQL's alone.
 *
 * The database here is a stand-in behind Kysely's real PostgreSQL compiler.
 * It answers the introspection with one table, `user`, that has only its id,
 * so the plan has tables to create, columns to add and indexes to build.
 */
function postgresWithAUserTable(): Dialect {
	const connection = {
		async executeQuery<O>(query: CompiledQuery): Promise<QueryResult<O>> {
			if (query.sql.includes("pg_catalog.pg_attribute")) {
				return {
					rows: [
						{
							schema: "auth",
							table: "user",
							isView: false,
							isForeign: false,
							column: "id",
							dataType: "text",
							isNullable: false,
							hasDefaultValue: false,
							isAutoIncrementing: false,
						},
					] as O[],
				};
			}
			return { rows: [] };
		},
		async *streamQuery(): AsyncIterableIterator<never> {
			throw new Error("not supported");
		},
	};
	return {
		createAdapter: () => new PostgresAdapter(),
		createDriver: () => ({
			init: async () => {},
			acquireConnection: async () => connection,
			beginTransaction: async () => {},
			commitTransaction: async () => {},
			rollbackTransaction: async () => {},
			releaseConnection: async () => {},
			destroy: async () => {},
		}),
		createIntrospector: (db) => new PostgresIntrospector(db),
		createQueryCompiler: () => new PostgresQueryCompiler(),
	};
}

const onPostgres = (): EntroAuthOptions => ({
	database: {
		dialect: postgresWithAUserTable(),
		type: "postgres",
		schemaName: "auth",
	},
});

const statements = async (ifNotExists: boolean) => {
	const { compileMigrations } = await getMigrations(onPostgres(), {
		throwOnUnsafe: false,
		ifNotExists,
	});
	return (await compileMigrations())
		.split(";")
		.map((statement) => statement.trim())
		.filter(Boolean);
};

describe("getMigrations with ifNotExists", () => {
	it("writes every table, column and index so that it can be run again", async () => {
		const plan = await statements(true);
		const starting = (prefix: string) =>
			plan.filter((statement) => statement.startsWith(prefix));

		// The plan has each kind of statement, or the checks below prove nothing.
		expect(starting("create table").length).toBeGreaterThan(0);
		expect(starting("alter table").length).toBeGreaterThan(0);
		expect(
			plan.filter((statement) => /^create (unique )?index/.test(statement))
				.length,
		).toBeGreaterThan(0);

		for (const statement of plan) {
			if (statement.startsWith("create table")) {
				expect(statement).toMatch(/^create table if not exists /);
			} else if (/^create (unique )?index/.test(statement)) {
				expect(statement).toMatch(/^create (unique )?index if not exists /);
			} else if (statement.startsWith("alter table")) {
				expect(statement).toMatch(/ add column if not exists /);
			} else {
				expect(statement).toMatch(/^create schema if not exists /);
			}
		}
	});

	it("writes plain statements without it", async () => {
		const plan = await statements(false);
		const repeatable = plan.filter(
			(statement) =>
				statement.includes("if not exists") &&
				!statement.startsWith("create schema"),
		);
		expect(repeatable).toEqual([]);
	});

	it("is refused for a database that cannot add a column only if it is missing", async () => {
		await expect(
			getMigrations(
				{ database: new DatabaseSync(":memory:") },
				{ throwOnUnsafe: false, ifNotExists: true },
			),
		).rejects.toThrow(/PostgreSQL/);
	});
});
