import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { SqlDatabase, SqlStatement, SqlValue } from "../src/store";

/**
 * The D1 calls the Worker makes, over an in-memory SQLite database (Node's
 * `node:sqlite`) with the migrations in `../migrations` applied. D1 is
 * SQLite, so the Worker's SQL runs as written; D1's own behavior (its
 * network API, limits, replication) is not reproduced.
 */
export function createTestDatabase(): SqlDatabase & { sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(":memory:");
	// D1 enforces foreign keys.
	sqlite.exec("PRAGMA foreign_keys = ON");
	const migrations = new URL("../migrations/", import.meta.url);
	for (const file of readdirSync(migrations)
		.filter((name) => name.endsWith(".sql"))
		.sort()) {
		sqlite.exec(readFileSync(new URL(file, migrations), "utf8"));
	}

	function statement(query: string, values: SqlValue[]): SqlStatement {
		return {
			bind: (...next) => statement(query, next),
			first: async () => {
				const row = sqlite.prepare(query).get(...values);
				return row === undefined ? null : { ...row };
			},
			all: async () => ({
				results: sqlite
					.prepare(query)
					.all(...values)
					.map((row) => ({ ...row })),
			}),
			run: async () => sqlite.prepare(query).run(...values),
		};
	}

	return {
		sqlite,
		prepare: (query) => statement(query, []),
		batch: async (statements) => {
			sqlite.exec("BEGIN");
			try {
				for (const each of statements) await each.run();
				sqlite.exec("COMMIT");
			} catch (error) {
				sqlite.exec("ROLLBACK");
				throw error;
			}
			return [];
		},
	};
}
