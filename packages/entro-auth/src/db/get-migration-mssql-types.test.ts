import type { EntroAuthOptions } from "@entro-auth/core";
import type {
	ColumnMetadata,
	DatabaseConnection,
	Dialect,
	TableMetadata,
} from "kysely";
import { MssqlAdapter, MssqlQueryCompiler } from "kysely";
import { describe, expect, it } from "vitest";
import { organization } from "../plugins/organization";
import { getMigrations } from "./get-migration";

interface ExistingColumn {
	name: string;
	dataType: string;
	/** `sys.columns.max_length`: bytes, -1 for `max`. */
	maxLength?: number;
	isNullable?: boolean;
}

/**
 * A SQL Server that answers the generator's introspection queries from
 * `tables` and records every statement it is sent.
 */
function createMssqlDialect(tables: Record<string, ExistingColumn[]> = {}) {
	const executed: string[] = [];
	const metadata: TableMetadata[] = Object.entries(tables).map(
		([name, columns]) => ({
			name,
			schema: "dbo",
			isView: false,
			isForeign: false,
			columns: columns.map((column): ColumnMetadata => ({
				name: column.name,
				dataType: column.dataType,
				isNullable: column.isNullable ?? false,
				isAutoIncrementing: false,
				hasDefaultValue: false,
			})),
		}),
	);
	const columnBounds = Object.entries(tables).flatMap(([tableName, columns]) =>
		columns.map((column) => ({
			tableName,
			columnName: column.name,
			maxIndexBytes: column.maxLength ?? null,
		})),
	);
	const connection: DatabaseConnection = {
		async executeQuery<R>(compiledQuery: { sql: string }) {
			executed.push(compiledQuery.sql);
			if (compiledQuery.sql.includes("SCHEMA_NAME()")) {
				return { rows: [{ schemaName: "dbo" }] as R[] };
			}
			if (compiledQuery.sql.includes("columns.max_length")) {
				return { rows: columnBounds as R[] };
			}
			return { rows: [] };
		},
		async *streamQuery() {
			throw new Error("The migration plan must not stream queries");
		},
	};
	const dialect: Dialect = {
		createAdapter: () => new MssqlAdapter(),
		createDriver: () => ({
			async init() {},
			async acquireConnection() {
				return connection;
			},
			async beginTransaction() {},
			async commitTransaction() {},
			async rollbackTransaction() {},
			async releaseConnection() {},
			async destroy() {},
		}),
		createIntrospector: () => ({
			async getSchemas() {
				return [{ name: "dbo" }];
			},
			async getTables() {
				return metadata;
			},
		}),
		createQueryCompiler: () => new MssqlQueryCompiler(),
	};
	return { dialect, executed };
}

/** The columns of `user` as the generator creates them on SQL Server. */
const varcharUserColumns: ExistingColumn[] = [
	{ name: "id", dataType: "varchar", maxLength: 36 },
	{ name: "name", dataType: "varchar", maxLength: 255 },
	{ name: "email", dataType: "varchar", maxLength: 255 },
	{ name: "emailVerified", dataType: "smallint", maxLength: 2 },
	{ name: "image", dataType: "varchar", maxLength: 8000, isNullable: true },
	{ name: "createdAt", dataType: "datetime2", maxLength: 7 },
	{ name: "updatedAt", dataType: "datetime2", maxLength: 7 },
];

function columnDefinition(migration: string, table: string, column: string) {
	const statement = migration
		.split(";")
		.find((part) => part.includes(`create table "${table}"`));
	return statement?.match(
		new RegExp(`"${column}" ([a-z0-9]+(?:\\([a-z0-9]+\\))?)`),
	)?.[1];
}

/**
 * SQL Server rejects a foreign key unless both columns have the same type and
 * length (errors 1778 and 1753).
 *
 * @see https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-1000-to-1999
 */
describe("get-migration: SQL Server foreign keys to non-id columns", () => {
	const notes = {
		id: "notes",
		schema: {
			orgNote: {
				fields: {
					orgSlug: {
						type: "string",
						required: true,
						references: { model: "organization", field: "slug" },
					},
					authorId: {
						type: "string",
						required: true,
						references: { model: "user", field: "id" },
					},
				},
			},
		},
	} satisfies NonNullable<EntroAuthOptions["plugins"]>[number];

	it("copies the referenced column the migration creates", async () => {
		const { dialect } = createMssqlDialect();
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			plugins: [organization(), notes],
		};

		const migration = await (await getMigrations(config)).compileMigrations();

		expect(columnDefinition(migration, "organization", "slug")).toBe(
			"varchar(255)",
		);
		expect(columnDefinition(migration, "orgNote", "orgSlug")).toBe(
			"varchar(255)",
		);
		expect(columnDefinition(migration, "orgNote", "authorId")).toBe(
			"varchar(36)",
		);
	});

	it("copies the referenced column an older migration created", async () => {
		const { dialect } = createMssqlDialect({
			user: varcharUserColumns,
			organization: [
				{ name: "id", dataType: "varchar", maxLength: 36 },
				{ name: "name", dataType: "varchar", maxLength: 255 },
				{ name: "slug", dataType: "varchar", maxLength: 255 },
				{
					name: "logo",
					dataType: "varchar",
					maxLength: 8000,
					isNullable: true,
				},
				{ name: "createdAt", dataType: "datetime2", maxLength: 7 },
				{
					name: "metadata",
					dataType: "varchar",
					maxLength: 8000,
					isNullable: true,
				},
			],
		});
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			plugins: [organization(), notes],
		};

		const { toBeCreated, compileMigrations } = await getMigrations(config);
		const migration = await compileMigrations();

		expect(toBeCreated.map(({ table }) => table)).toContain("orgNote");
		expect(columnDefinition(migration, "orgNote", "orgSlug")).toBe(
			"varchar(255)",
		);
		expect(migration).toContain(
			'"orgSlug" varchar(255) not null references "organization" ("slug")',
		);
	});
});
