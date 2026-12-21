import { DatabaseSync } from "node:sqlite";
import type { EntroAuthOptions } from "@entro-auth/core";
import { Kysely } from "kysely";
import { describe, expect, it } from "vitest";
import { kyselyAdapter } from "./kysely-adapter";
import { NodeSqliteDialect } from "./node-sqlite-dialect";

/**
 * A plugin shaped like the OAuth provider's tokens: a client owned by a user,
 * and tokens that reference the client, the user and (set null) the session.
 * Each token is reachable from `user` along several paths, which SQL Server
 * refuses to cascade (error 1785).
 */
const tokens = {
	id: "tokens",
	schema: {
		client: {
			fields: {
				clientId: { type: "string", required: true, unique: true },
				userId: {
					type: "string",
					required: true,
					references: { model: "user", field: "id", onDelete: "cascade" },
				},
			},
		},
		token: {
			fields: {
				clientId: {
					type: "string",
					required: true,
					references: {
						model: "client",
						field: "clientId",
						onDelete: "cascade",
					},
				},
				userId: {
					type: "string",
					required: true,
					references: { model: "user", field: "id", onDelete: "cascade" },
				},
				sessionId: {
					type: "string",
					required: false,
					references: { model: "session", field: "id", onDelete: "set null" },
				},
			},
		},
	},
} satisfies NonNullable<EntroAuthOptions["plugins"]>[number];

/**
 * A database whose foreign keys are all `NO ACTION`, as SQL Server keeps the
 * keys that would give a table a second cascading path. The adapter is told
 * it talks to SQL Server; the statements it sends here are plain SQL.
 */
function createNoActionDatabase() {
	const sqlite = new DatabaseSync(":memory:");
	sqlite.exec(`
		PRAGMA foreign_keys = ON;
		CREATE TABLE "user" (id TEXT PRIMARY KEY, name TEXT, email TEXT, emailVerified INTEGER, image TEXT, createdAt TEXT, updatedAt TEXT);
		CREATE TABLE session (id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES "user" (id), token TEXT, expiresAt TEXT, createdAt TEXT, updatedAt TEXT, ipAddress TEXT, userAgent TEXT);
		CREATE TABLE account (id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES "user" (id), accountId TEXT, providerId TEXT);
		CREATE TABLE client (id TEXT PRIMARY KEY, clientId TEXT NOT NULL UNIQUE, userId TEXT NOT NULL REFERENCES "user" (id));
		CREATE TABLE token (id TEXT PRIMARY KEY, clientId TEXT NOT NULL REFERENCES client (clientId), userId TEXT NOT NULL REFERENCES "user" (id), sessionId TEXT REFERENCES session (id));
		INSERT INTO "user" (id, name) VALUES ('u1', 'Ada'), ('u2', 'Grace');
		INSERT INTO session (id, userId) VALUES ('s1', 'u1'), ('s2', 'u2');
		INSERT INTO account (id, userId) VALUES ('a1', 'u1');
		INSERT INTO client (id, clientId, userId) VALUES ('c1', 'client-1', 'u1'), ('c2', 'client-2', 'u2');
		INSERT INTO token (id, clientId, userId, sessionId) VALUES
			('t1', 'client-1', 'u1', 's1'),
			('t2', 'client-2', 'u1', 's2'),
			('t3', 'client-1', 'u2', 's2'),
			('t4', 'client-2', 'u2', 's2');
	`);
	const db = new Kysely({
		dialect: new NodeSqliteDialect({ database: sqlite }),
	});
	const adapter = kyselyAdapter(db, { type: "mssql" })({
		plugins: [tokens],
	});
	const ids = (table: string) =>
		(
			sqlite.prepare(`SELECT id FROM "${table}" ORDER BY id`).all() as {
				id: string;
			}[]
		).map(({ id }) => id);
	return { sqlite, adapter, ids };
}

describe("kysely-adapter: deletes on SQL Server", () => {
	it("removes every row that references a deleted user before the user", async () => {
		const { adapter, ids } = createNoActionDatabase();

		await adapter.delete({
			model: "user",
			where: [{ field: "id", value: "u1" }],
		});

		expect(ids("user")).toEqual(["u2"]);
		expect(ids("session")).toEqual(["s2"]);
		expect(ids("account")).toEqual([]);
		expect(ids("client")).toEqual(["c2"]);
		// t1 and t2 belong to u1; t3 used u1's client.
		expect(ids("token")).toEqual(["t4"]);
	});

	it("clears set-null references to deleted sessions and keeps the rows", async () => {
		const { adapter, ids, sqlite } = createNoActionDatabase();

		const deleted = await adapter.deleteMany({
			model: "session",
			where: [{ field: "userId", value: "u2" }],
		});

		expect(deleted).toBe(1);
		expect(ids("session")).toEqual(["s1"]);
		expect(ids("token")).toEqual(["t1", "t2", "t3", "t4"]);
		expect(
			sqlite
				.prepare(`SELECT id, sessionId FROM token ORDER BY id`)
				.all()
				.map((row) => ({ ...row })),
		).toEqual([
			{ id: "t1", sessionId: "s1" },
			{ id: "t2", sessionId: null },
			{ id: "t3", sessionId: null },
			{ id: "t4", sessionId: null },
		]);
	});

	it("removes rows that reference a deleted row by a non-id column", async () => {
		const { adapter, ids } = createNoActionDatabase();

		await adapter.delete({
			model: "client",
			where: [{ field: "clientId", value: "client-2" }],
		});

		expect(ids("client")).toEqual(["c1"]);
		expect(ids("token")).toEqual(["t1", "t3"]);
	});

	it("clears a set-null parent pointer in the same table", async () => {
		const sqlite = new DatabaseSync(":memory:");
		sqlite.exec(`
			PRAGMA foreign_keys = ON;
			CREATE TABLE folder (id TEXT PRIMARY KEY, parentId TEXT REFERENCES folder (id));
			INSERT INTO folder (id, parentId) VALUES ('root', NULL), ('child', 'root'), ('other', NULL);
		`);
		const db = new Kysely({
			dialect: new NodeSqliteDialect({ database: sqlite }),
		});
		const adapter = kyselyAdapter(db, { type: "mssql" })({
			plugins: [
				{
					id: "folders",
					schema: {
						folder: {
							fields: {
								parentId: {
									type: "string",
									required: false,
									references: {
										model: "folder",
										field: "id",
										onDelete: "set null",
									},
								},
							},
						},
					},
				},
			],
		});

		await adapter.delete({
			model: "folder",
			where: [{ field: "id", value: "root" }],
		});

		expect(
			sqlite
				.prepare(`SELECT id, parentId FROM folder ORDER BY id`)
				.all()
				.map((row) => ({ ...row })),
		).toEqual([
			{ id: "child", parentId: null },
			{ id: "other", parentId: null },
		]);
	});

	it("leaves the delete alone on other databases", async () => {
		const sqlite = new DatabaseSync(":memory:");
		sqlite.exec(`
			PRAGMA foreign_keys = ON;
			CREATE TABLE "user" (id TEXT PRIMARY KEY);
			CREATE TABLE session (id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES "user" (id));
			INSERT INTO "user" (id) VALUES ('u1');
			INSERT INTO session (id, userId) VALUES ('s1', 'u1');
		`);
		const db = new Kysely({
			dialect: new NodeSqliteDialect({ database: sqlite }),
		});
		const adapter = kyselyAdapter(db, { type: "sqlite" })({});

		await expect(
			adapter.delete({ model: "user", where: [{ field: "id", value: "u1" }] }),
		).rejects.toThrow(/FOREIGN KEY/);
	});
});
