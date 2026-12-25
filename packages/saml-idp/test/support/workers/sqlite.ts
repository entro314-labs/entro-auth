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
	return db;
}
