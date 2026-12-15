import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/node-sqlite";
import { describe, expect, it } from "vitest";
import { drizzleAdapter } from "./drizzle-adapter";

/**
 * Drizzle's synchronous SQLite drivers send `commit` as soon as the
 * transaction callback returns, without awaiting the promise the adapter's
 * callback returns, so a failed write rolls nothing back.
 */
describe("transaction on a synchronous SQLite driver", () => {
	it("refuses transaction: true at start-up", () => {
		const db = drizzle({ client: new DatabaseSync(":memory:") });
		expect(() =>
			drizzleAdapter(db, { provider: "sqlite", transaction: true }),
		).toThrow(/synchronous SQLite driver/);
	});

	it("accepts the same driver without transactions", () => {
		const db = drizzle({ client: new DatabaseSync(":memory:") });
		expect(() =>
			drizzleAdapter(db, { provider: "sqlite", transaction: false }),
		).not.toThrow();
	});
});
