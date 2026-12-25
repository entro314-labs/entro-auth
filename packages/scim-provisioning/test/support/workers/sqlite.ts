// `node:sqlite` in the Workers run (vitest.workers.config.ts points the import here): workerd has
// no SQLite of its own to open, so each `new DatabaseSync(":memory:")` is given a D1 database
// nothing has used yet. Entro Auth recognizes it as D1, as it does in a deployed Worker.
import type { D1Database } from "@entro-auth/core";
import { env } from "cloudflare:workers";

let opened = 0;

export function DatabaseSync(): D1Database {
	const db = env[`DB${opened}`];
	if (!db)
		throw new Error(
			`This test file opened all ${opened} D1 databases: bind more in vitest.workers.config.ts`,
		);
	opened++;
	return {
		batch: (statements) => db.batch(statements),
		exec: (sql) => db.exec(sql),
		// D1 ignores values given to `run` and `all`, where node:sqlite binds them. A test's own SQL
		// passes them, so they are bound here, and `all` then answers rows as node:sqlite does.
		// Everything is a promise, so a test awaits it.
		prepare(sql) {
			const statement = db.prepare(sql);
			const all = statement.all.bind(statement);
			return Object.assign(statement, {
				run: (...values: unknown[]) => statement.bind(...values).all(),
				all: async (...values: unknown[]) =>
					values.length
						? (await statement.bind(...values).all()).results
						: all(),
			});
		},
	};
}
