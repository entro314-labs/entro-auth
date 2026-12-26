import { DatabaseSync } from "node:sqlite";
import type { DatabaseConnection, Dialect, Driver } from "kysely";
import { Kysely } from "kysely";
import { describe, expect, it } from "vitest";
import { kyselyAdapter } from "./kysely-adapter";
import { NodeSqliteDialect } from "./node-sqlite-dialect";

/** A dialect whose driver leaves `numAffectedRows` out, which Kysely allows. */
function uncounted(database: DatabaseSync): Dialect {
	const dialect = new NodeSqliteDialect({ database });
	const silent = (connection: DatabaseConnection): DatabaseConnection => ({
		async executeQuery(query) {
			const { numAffectedRows: _, ...result } =
				await connection.executeQuery(query);
			return result as never;
		},
		streamQuery: (...args) => connection.streamQuery(...args),
	});
	return {
		createAdapter: () => dialect.createAdapter(),
		createIntrospector: (db) => dialect.createIntrospector(db),
		createQueryCompiler: () => dialect.createQueryCompiler(),
		createDriver(): Driver {
			const driver = dialect.createDriver();
			const connections = new WeakMap<DatabaseConnection, DatabaseConnection>();
			const inner = (connection: DatabaseConnection) =>
				connections.get(connection) ?? connection;
			return {
				init: () => driver.init(),
				async acquireConnection() {
					const connection = await driver.acquireConnection();
					const wrapped = silent(connection);
					connections.set(wrapped, connection);
					return wrapped;
				},
				beginTransaction: (connection, settings) =>
					driver.beginTransaction(inner(connection), settings),
				commitTransaction: (connection) =>
					driver.commitTransaction(inner(connection)),
				rollbackTransaction: (connection) =>
					driver.rollbackTransaction(inner(connection)),
				releaseConnection: (connection) =>
					driver.releaseConnection(inner(connection)),
				destroy: () => driver.destroy(),
			};
		},
	};
}

describe("a dialect that does not count the rows of a write", () => {
	const setup = (type: "sqlite" | "mysql") => {
		const sqlite = new DatabaseSync(":memory:");
		sqlite.exec("create table thing (id text primary key, name text)");
		sqlite.exec(
			"insert into thing (id, name) values ('1', 'a'), ('2', 'a'), ('3', 'b')",
		);
		const adapter = kyselyAdapter(
			new Kysely<any>({ dialect: uncounted(sqlite) }),
			{ type },
		)({
			plugins: [
				{
					id: "things",
					schema: { thing: { fields: { name: { type: "string" } } } },
				},
			],
		});
		const rename = (from: string) =>
			adapter.updateMany({
				model: "thing",
				where: [{ field: "name", value: from }],
				update: { name: "c" },
			});
		return { adapter, rename };
	};

	it("does not have an update taken for one that matched nothing", async () => {
		const { rename } = setup("sqlite");
		expect(await rename("a")).toBe(2);
		expect(await rename("a")).toBe(0);
	});

	it("does not have a delete taken for one either", async () => {
		const { adapter } = setup("sqlite");
		const remove = () =>
			adapter.deleteMany({
				model: "thing",
				where: [{ field: "name", value: "a" }],
			});
		expect(await remove()).toBe(2);
		expect(await remove()).toBe(0);
	});

	it.each(["update", "deleteMany"] as const)(
		"fails for %s too where the rows cannot be returned",
		async (method) => {
			const { adapter } = setup("mysql");
			const query = {
				model: "thing",
				where: [{ field: "id", value: "1" }],
				update: { name: "c" },
			};
			await expect(adapter[method](query)).rejects.toThrow(
				"did not tell how many rows",
			);
		},
	);

	it("fails where the rows cannot be returned, and is not taken for 0", async () => {
		const { rename } = setup("mysql");
		await expect(rename("a")).rejects.toThrow("did not tell how many rows");
	});
});
