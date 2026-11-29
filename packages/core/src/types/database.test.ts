import type { Database as BunDatabase } from "bun:sqlite";
import type { DatabaseSync } from "node:sqlite";
import type { D1Database as CloudflareD1Database } from "@cloudflare/workers-types";
import { describe, expectTypeOf, it } from "vitest";
import type {
	BunSqliteDatabase,
	D1Database,
	NodeSqliteDatabase,
} from "./database";
import type { EntroAuthOptions } from "./init-options";

describe("D1Database", () => {
	it("accepts Cloudflare's D1 database type", () => {
		expectTypeOf<CloudflareD1Database>().toExtend<D1Database>();
	});
});

describe("the SQLite databases of Bun and Node.js", () => {
	type DatabaseOption = NonNullable<EntroAuthOptions["database"]>;

	it("accepts a bun:sqlite database", () => {
		expectTypeOf<BunDatabase>().toExtend<BunSqliteDatabase>();
		expectTypeOf<BunDatabase>().toExtend<DatabaseOption>();
	});

	it("accepts a node:sqlite database", () => {
		expectTypeOf<DatabaseSync>().toExtend<NodeSqliteDatabase>();
		expectTypeOf<DatabaseSync>().toExtend<DatabaseOption>();
	});

	it("is a type, where one driver that does not resolve made it an error type", () => {
		expectTypeOf<DatabaseOption>().not.toBeAny();
		expectTypeOf<number>().not.toExtend<DatabaseOption>();
	});
});
