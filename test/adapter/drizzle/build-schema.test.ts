import type { EntroAuthOptions } from "@entro-auth/core";
import { schemaCheckFor } from "@entro-auth/core/db/internal";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
import { passkey } from "@entro-auth/passkey";
import type { AnyColumn } from "drizzle-orm";
import { getColumns, is, Param, SQL, StringChunk, Table } from "drizzle-orm";
import {
	MySqlTable,
	getTableConfig as mysqlTableConfig,
} from "drizzle-orm/mysql-core";
import { PgTable, getTableConfig as pgTableConfig } from "drizzle-orm/pg-core";
import {
	SQLiteTable,
	getTableConfig as sqliteTableConfig,
} from "drizzle-orm/sqlite-core";
import {
	admin,
	anonymous,
	jwt,
	organization,
	phoneNumber,
	twoFactor,
	username,
} from "entro-auth/plugins";
import { afterAll, describe, expect, it } from "vitest";
import { removeGeneratedSchemas, schemaFor, splitSchema } from "./schema";

/**
 * `buildDrizzleSchema` builds at run time the schema `generateDrizzleSchema`
 * writes as source. Both come from one description; this checks that the
 * Drizzle objects they end up as are the same, table by table and relation by
 * relation, for each dialect and a spread of configurations.
 */
const plugins = [
	twoFactor(),
	username(),
	admin(),
	anonymous(),
	jwt(),
	organization({ teams: { enabled: true } }),
	phoneNumber(),
	passkey(),
];

const variants: Record<string, EntroAuthOptions> = {
	plain: {},
	plugins: { plugins },
	"number ids": { plugins, advanced: { database: { generateId: "serial" } } },
	"uuid ids": { plugins, advanced: { database: { generateId: "uuid" } } },
	renamed: {
		plugins,
		user: {
			modelName: "members",
			fields: { email: "emailAddress" },
			additionalFields: {
				role: { type: ["reader", "writer"], defaultValue: "reader" },
				tags: { type: "string[]", required: false, defaultValue: ["a"] },
				scores: { type: "number[]", required: false },
				settings: { type: "json", required: false, defaultValue: { a: 1 } },
				visits: { type: "number", bigint: true, required: false },
				nickname: { type: "string", sortable: true, required: false },
			},
		},
		session: { modelName: "sessions" },
	},
};

const adapterConfigs = [
	{},
	{ usePlural: true },
	{ camelCase: true },
	{ schemaName: "auth" },
] as const;

function tableConfig(table: unknown) {
	if (is(table, PgTable)) return pgTableConfig(table);
	if (is(table, MySqlTable)) return mysqlTableConfig(table);
	if (is(table, SQLiteTable)) return sqliteTableConfig(table);
	throw new Error("Not a Postgres, MySQL or SQLite table.");
}

const sqlText = (value: unknown) =>
	is(value, SQL)
		? value.queryChunks
				.map((chunk) => {
					if (is(chunk, StringChunk)) return String(chunk.value);
					if (is(chunk, Param)) return JSON.stringify(chunk.value);
					return String(chunk);
				})
				.join("")
		: value;

const columnName = (column: AnyColumn) => column.name;

/**
 * A table as plain data, from what Drizzle reports about it. The built and the
 * generated tables come from two installed copies of `drizzle-orm`, so tables
 * are taken as `unknown` and recognized with `is()`, which works across copies.
 */
function describeTable(table: unknown) {
	if (!is(table, Table)) throw new Error("Not a Drizzle table.");
	const config = tableConfig(table);
	return {
		name: config.name,
		schema: "schema" in config ? config.schema : undefined,
		columns: Object.entries(getColumns(table)).map(([key, column]) => ({
			key,
			name: column.name,
			sqlType: column.getSQLType(),
			notNull: column.notNull,
			primary: column.primary,
			hasDefault: column.hasDefault,
			default: sqlText(column.default),
			onUpdate: column.onUpdateFn?.toString(),
			unique: column.isUnique,
			uniqueName: column.uniqueName,
			identity: column.generatedIdentity?.type,
			autoIncrement:
				"autoIncrement" in column ? column.autoIncrement : undefined,
			enumValues: column.enumValues,
		})),
		indexes: config.indexes.map((index) => ({
			name: index.config.name,
			unique: index.config.unique,
			columns: index.config.columns.map((column) =>
				is(column, SQL)
					? sqlText(column)
					: "name" in column
						? column.name
						: undefined,
			),
		})),
		foreignKeys: config.foreignKeys.map((fk) => {
			const reference = fk.reference();
			return {
				columns: reference.columns.map(columnName),
				foreignColumns: reference.foreignColumns.map(columnName),
				foreignTable: tableConfig(reference.foreignTable).name,
				onDelete: fk.onDelete,
			};
		}),
	};
}

interface RelationLike {
	targetTableName: string;
	sourceColumns: AnyColumn[];
	targetColumns: AnyColumn[];
	relationType: string;
}

/** A relations part as plain data. */
function describeRelations(relations: unknown) {
	const result: Record<string, Record<string, unknown>> = {};
	for (const [tableName, config] of Object.entries(
		(relations ?? {}) as Record<
			string,
			{ relations: Record<string, RelationLike> }
		>,
	)) {
		if (Object.keys(config.relations).length === 0) continue;
		result[tableName] = Object.fromEntries(
			Object.entries(config.relations).map(([key, relation]) => [
				key,
				{
					type: relation.relationType,
					target: relation.targetTableName,
					from: relation.sourceColumns.map(columnName),
					to: relation.targetColumns.map(columnName),
				},
			]),
		);
	}
	return result;
}

afterAll(async () => {
	for (const provider of ["pg", "mysql", "sqlite"] as const) {
		await removeGeneratedSchemas(provider);
	}
});

for (const provider of ["pg", "mysql", "sqlite"] as const) {
	describe(`buildDrizzleSchema on ${provider}`, () => {
		for (const [variant, options] of Object.entries(variants)) {
			for (const config of adapterConfigs) {
				it(`${variant} ${JSON.stringify(config)}`, async () => {
					const adapterConfig = { provider, ...config };
					const generated = splitSchema(
						(await schemaFor(options, provider, config)).schema,
					);
					const built = buildDrizzleSchema(options, adapterConfig);

					const generatedTables = Object.entries(generated.schema).filter(
						([, table]) => is(table, Table),
					);
					expect(Object.keys(built.tables)).toEqual(
						generatedTables.map(([key]) => key),
					);
					for (const [key, table] of generatedTables) {
						const builtTable = built.tables[key];
						expect(builtTable).toBeDefined();
						expect(describeTable(builtTable!)).toEqual(describeTable(table));
					}
					expect(describeRelations(built.relations)).toEqual(
						describeRelations(generated.relations),
					);
					// The adapter's own check of a schema object against the
					// configuration; it rejects on any missing table or column.
					const adapter = drizzleAdapter(
						{},
						{
							...adapterConfig,
							schema: { ...built.tables, relations: built.relations },
						},
					)(options);
					await expect(schemaCheckFor(adapter)?.()).resolves.toBeUndefined();
				});
			}
		}
	});
}
