import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { SqlDatabase, SqlRow, SqlStatement, SqlValue } from "../src/store";

/** D1's limits that SQLite can enforce per connection. */
export const D1_LIMITS = {
	/** Bytes in a LIKE or GLOB pattern. */
	likePatternLength: 50,
	/** Bound parameters per query. */
	variableNumber: 100,
	/** Bytes in an SQL statement. */
	sqlLength: 100_000,
	/** Bytes in a string, BLOB or row. */
	length: 2_000_000,
	/** Columns in a table or result. */
	column: 100,
	/** Arguments to an SQL function. */
	functionArg: 127,
};

/** D1's limit on one query's result (developers.cloudflare.com/d1/platform/limits/). */
export const D1_MAX_RESULT_BYTES = 50_000_000;

function checkResultSize(rows: unknown[]): void {
	// Rows as JSON: close to the bytes D1 sends back, and enough to catch a
	// query that would cross the limit by an order of magnitude.
	const size = JSON.stringify(rows).length;
	if (size > D1_MAX_RESULT_BYTES) {
		throw new Error(
			`D1_ERROR: the result is ${size} bytes, over D1's ${D1_MAX_RESULT_BYTES}.`,
		);
	}
}

/**
 * The D1 calls the Worker makes, over an in-memory SQLite database (Node's
 * `node:sqlite`) with the migrations in `../migrations` applied. D1 is
 * SQLite, so the Worker's SQL runs as written, under D1's per-query limits
 * (see {@link D1_LIMITS}). D1's network API, per-invocation query count and
 * replication are not reproduced.
 */
export function createTestDatabase(): SqlDatabase & { sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(":memory:");
	// D1 enforces foreign keys.
	sqlite.exec("PRAGMA foreign_keys = ON");
	// D1's documented per-query limits (developers.cloudflare.com/d1/platform/
	// limits/), enforced by SQLite itself, so a query D1 would refuse fails
	// here too.
	Object.assign(sqlite.limits, D1_LIMITS);
	const migrations = new URL("../migrations/", import.meta.url);
	for (const file of readdirSync(migrations)
		.filter((name) => name.endsWith(".sql"))
		.sort()) {
		sqlite.exec(readFileSync(new URL(file, migrations), "utf8"));
	}

	// The query and parameters behind each statement, so a batch can run them
	// synchronously: D1 runs a batch as one unit, and an await between its
	// statements would let a concurrent batch interleave.
	const sources = new WeakMap<
		SqlStatement,
		{ query: string; values: SqlValue[] }
	>();

	function statement(query: string, values: SqlValue[]): SqlStatement {
		const created: SqlStatement = {
			bind: (...next) => statement(query, next),
			first: async () => {
				const row = sqlite.prepare(query).get(...values);
				return row === undefined ? null : { ...row };
			},
			all: async () => {
				const results = sqlite
					.prepare(query)
					.all(...values)
					.map((row) => ({ ...row }));
				checkResultSize(results);
				return { results };
			},
			run: async () => sqlite.prepare(query).run(...values),
		};
		sources.set(created, { query, values });
		return created;
	}

	return {
		sqlite,
		prepare: (query) => statement(query, []),
		batch: async (statements) => {
			sqlite.exec("BEGIN");
			const results: { results: SqlRow[] }[] = [];
			try {
				for (const each of statements) {
					const source = sources.get(each);
					if (!source) throw new Error("Not a statement of this database.");
					const rows = sqlite
						.prepare(source.query)
						.all(...source.values)
						.map((row) => ({ ...row }));
					results.push({ results: rows });
				}
				sqlite.exec("COMMIT");
			} catch (error) {
				sqlite.exec("ROLLBACK");
				throw error;
			}
			return results;
		},
	};
}
