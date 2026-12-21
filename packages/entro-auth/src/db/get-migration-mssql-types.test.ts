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

/** The columns of `user` as the generator created them before `nvarchar`. */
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
 * `varchar` keeps only the collation's code page: under SQL Server's default
 * collation, Greek, CJK and emoji text was stored as `?`.
 *
 * @see https://learn.microsoft.com/en-us/sql/relational-databases/collations/collation-and-unicode-support
 */
describe("get-migration: SQL Server string columns", () => {
	it("creates Unicode string columns, bounded where they are keys", async () => {
		const { dialect } = createMssqlDialect();
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			plugins: [organization()],
			user: {
				additionalFields: {
					tier: { type: ["free", "pro"], required: false },
					tags: { type: "string[]", required: false },
				},
			},
		};

		const migration = await (await getMigrations(config)).compileMigrations();

		expect(columnDefinition(migration, "user", "name")).toBe("nvarchar(255)");
		expect(columnDefinition(migration, "user", "email")).toBe("nvarchar(255)");
		expect(columnDefinition(migration, "user", "image")).toBe("nvarchar(max)");
		expect(columnDefinition(migration, "user", "tier")).toBe("nvarchar(max)");
		expect(columnDefinition(migration, "user", "tags")).toBe("nvarchar(max)");
		expect(columnDefinition(migration, "organization", "name")).toBe(
			"nvarchar(255)",
		);
		expect(columnDefinition(migration, "organization", "metadata")).toBe(
			"nvarchar(max)",
		);
		// An indexed column must stay bounded: `nvarchar(max)` cannot be a key.
		expect(columnDefinition(migration, "verification", "identifier")).toBe(
			"nvarchar(255)",
		);
		expect(migration).toContain(
			'create index "verification_identifier_idx" on "verification" ("identifier")',
		);
		// Ids and the keys that reference them stay `varchar(36)`, so a new table
		// can reference an id column an older migration created.
		expect(columnDefinition(migration, "user", "id")).toBe("varchar(36)");
		expect(columnDefinition(migration, "session", "userId")).toBe(
			"varchar(36)",
		);
		expect(migration).not.toMatch(/\bvarchar\((255|8000)\)/);
	});

	it("adds new columns to an existing table as Unicode", async () => {
		const { dialect } = createMssqlDialect({ user: varcharUserColumns });
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			user: {
				additionalFields: {
					nickname: { type: "string", required: false },
					handle: { type: "string", required: false, sortable: true },
				},
			},
		};

		const migration = await (await getMigrations(config)).compileMigrations();

		expect(migration).toContain(
			'alter table "user" add "nickname" nvarchar(max)',
		);
		expect(migration).toContain(
			'alter table "user" add "handle" nvarchar(255)',
		);
	});

	it("leaves existing varchar columns alone", async () => {
		const warnings: string[] = [];
		const { dialect, executed } = createMssqlDialect({
			user: varcharUserColumns,
		});
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			logger: {
				level: "warn",
				log: (level, message) => {
					if (level === "warn") warnings.push(message);
				},
			},
		};

		const { toBeAdded, compileMigrations } = await getMigrations(config);
		const migration = await compileMigrations();

		expect(toBeAdded).toEqual([]);
		expect(migration).not.toContain('create table "user"');
		expect(migration).not.toContain('alter table "user"');
		expect(migration).not.toMatch(/alter column/i);
		expect(warnings.filter((warning) => warning.includes('"user"'))).toEqual(
			[],
		);
		expect(warnings.some((warning) => warning.includes("different type"))).toBe(
			false,
		);
		// The plan only read the database.
		expect(executed.every((statement) => !/^\s*alter/i.test(statement))).toBe(
			true,
		);
	});
});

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
			"nvarchar(255)",
		);
		expect(columnDefinition(migration, "orgNote", "orgSlug")).toBe(
			"nvarchar(255)",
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

	it("reads the length of an existing nvarchar column in characters", async () => {
		const { dialect } = createMssqlDialect({
			user: varcharUserColumns,
			organization: [
				{ name: "id", dataType: "varchar", maxLength: 36 },
				{ name: "name", dataType: "nvarchar", maxLength: 510 },
				{ name: "slug", dataType: "nvarchar", maxLength: 510 },
				{ name: "logo", dataType: "nvarchar", maxLength: -1, isNullable: true },
				{ name: "createdAt", dataType: "datetime2", maxLength: 7 },
				{
					name: "metadata",
					dataType: "nvarchar",
					maxLength: -1,
					isNullable: true,
				},
			],
		});
		const config: EntroAuthOptions = {
			database: { dialect, type: "mssql" },
			plugins: [organization(), notes],
		};

		const migration = await (await getMigrations(config)).compileMigrations();

		expect(columnDefinition(migration, "orgNote", "orgSlug")).toBe(
			"nvarchar(255)",
		);
	});
});
