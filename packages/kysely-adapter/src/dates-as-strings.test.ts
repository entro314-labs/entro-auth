import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import type { CompiledQuery, Dialect, QueryResult } from "kysely";
import {
	Kysely,
	PostgresAdapter,
	PostgresIntrospector,
	PostgresQueryCompiler,
} from "kysely";
import { describe, expect, it } from "vitest";
import { kyselyAdapter } from "./kysely-adapter";

/**
 * An application's own PostgreSQL client may hand timestamps over as text and
 * take them as text (postgres-js with a pass-through `timestamptz` type). Such
 * a client throws on a `Date` parameter, and what it returns is not a `Date`.
 * `datesAsStrings` lets the adapter share it.
 *
 * The client here is a stand-in behind Kysely's real PostgreSQL compiler: it
 * records what it is sent and answers with rows as PostgreSQL writes them.
 */
function stringTimestampClient(rows: Record<string, unknown>[]) {
	const sent: CompiledQuery[] = [];
	const connection = {
		async executeQuery<O>(query: CompiledQuery): Promise<QueryResult<O>> {
			sent.push(query);
			return { rows: rows as O[] };
		},
		async *streamQuery(): AsyncIterableIterator<never> {
			throw new Error("not supported");
		},
	};
	const dialect: Dialect = {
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
	const parameters = () => sent.flatMap((query) => [...query.parameters]);
	return { db: new Kysely<any>({ dialect }), parameters };
}

const options: EntroAuthOptions = {};
const storedUser = {
	id: "user-1",
	name: "Ada",
	email: "ada@example.com",
	emailVerified: true,
	image: null,
	// As PostgreSQL writes a timestamptz: microseconds, and an hours-only offset.
	createdAt: "2026-11-25 10:00:00.123456+00",
	updatedAt: "2026-11-25 12:30:00.5+02",
};

describe("kysely adapter with a client that takes timestamps as strings", () => {
	it("sends ISO strings in place of dates, in values and in conditions", async () => {
		const client = stringTimestampClient([storedUser]);
		const adapter = kyselyAdapter(client.db, {
			type: "postgres",
			datesAsStrings: true,
		})(options);
		const at = new Date("2026-11-25T10:00:00.123Z");

		await adapter.create({
			model: "user",
			data: {
				name: "Ada",
				email: "ada@example.com",
				emailVerified: true,
				createdAt: at,
				updatedAt: at,
			},
		});
		await adapter.findMany({
			model: "user",
			where: [{ field: "createdAt", operator: "gt", value: at }],
		});

		const sent = client.parameters();
		expect(sent.some((value) => value instanceof Date)).toBe(false);
		// Twice in the insert, once in the condition.
		expect(sent.filter((value) => value === at.toISOString())).toHaveLength(3);
	});

	it("turns the timestamps it reads back into dates", async () => {
		const client = stringTimestampClient([storedUser]);
		const adapter = kyselyAdapter(client.db, {
			type: "postgres",
			datesAsStrings: true,
		})(options);

		const user = await adapter.findOne<{ createdAt: Date; updatedAt: Date }>({
			model: "user",
			where: [{ field: "id", value: "user-1" }],
		});

		expect(user?.createdAt).toEqual(new Date("2026-11-25T10:00:00.123Z"));
		expect(user?.updatedAt).toEqual(new Date("2026-11-25T10:30:00.500Z"));
	});

	it("sends dates as they are without the option", async () => {
		const client = stringTimestampClient([storedUser]);
		const adapter = kyselyAdapter(client.db, { type: "postgres" })(options);

		await adapter.findMany({
			model: "user",
			where: [{ field: "createdAt", operator: "gt", value: new Date() }],
		});

		expect(client.parameters().some((value) => value instanceof Date)).toBe(
			true,
		);
	});
});
