import type { EntroAuthOptions } from "@entro-auth/core";
import type { EntroAuthDBSchema } from "@entro-auth/core/db";
import type {
	AnyColumn,
	AnyRelation,
	ColumnBuilderBase,
	Table,
} from "drizzle-orm";
import { defineRelationsPart, getColumns, sql } from "drizzle-orm";
import {
	bigint as mysqlBigint,
	boolean as mysqlBoolean,
	index as mysqlIndex,
	int as mysqlInt,
	json as mysqlJson,
	mysqlEnum,
	mysqlTable,
	text as mysqlText,
	timestamp as mysqlTimestamp,
	uniqueIndex as mysqlUniqueIndex,
	varchar as mysqlVarchar,
} from "drizzle-orm/mysql-core";
import type { MySqlColumn } from "drizzle-orm/mysql-core";
import type { PgColumn, PgSchema } from "drizzle-orm/pg-core";
import {
	bigint as pgBigint,
	boolean as pgBoolean,
	index as pgIndex,
	integer as pgInteger,
	jsonb as pgJsonb,
	pgSchema,
	pgTable,
	text as pgText,
	timestamp as pgTimestamp,
	uniqueIndex as pgUniqueIndex,
	uuid as pgUuid,
} from "drizzle-orm/pg-core";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import {
	index as sqliteIndex,
	integer as sqliteInteger,
	sqliteTable,
	text as sqliteText,
	uniqueIndex as sqliteUniqueIndex,
} from "drizzle-orm/sqlite-core";
import type {
	DrizzleColumnDescription,
	DrizzleIndexDescription,
	DrizzleProvider,
	DrizzleTableDescription,
} from "./describe-drizzle-schema";
import { describeDrizzleSchema } from "./describe-drizzle-schema";
import type { DB, DrizzleAdapterConfig } from "./drizzle-adapter";
import { drizzleAdapter } from "./drizzle-adapter";
import type { AuthRelations } from "./typed-relations";
import type { AuthTables } from "./typed-tables";

export type { AuthRelations } from "./typed-relations";
export type { AuthTables } from "./typed-tables";

type OnDelete = NonNullable<DrizzleColumnDescription["references"]>["onDelete"];

/**
 * The calls this module makes on a column builder, the same in every dialect.
 * Each dialect's builders have them; only their generic types differ.
 */
interface ColumnChain extends ColumnBuilderBase {
	array?(): ColumnChain;
	generatedByDefaultAsIdentity?(): ColumnChain;
	autoincrement?(): ColumnChain;
	default(value: unknown): ColumnChain;
	defaultNow?(): ColumnChain;
	$onUpdate(fn: () => unknown): ColumnChain;
	primaryKey(config?: { autoIncrement?: boolean }): ColumnChain;
	notNull(): ColumnChain;
	unique(): ColumnChain;
	references(
		ref: () => AnyColumn,
		actions?: { onDelete?: OnDelete },
	): ColumnChain;
}

interface Dialect {
	provider: DrizzleProvider;
	column(column: DrizzleColumnDescription): ColumnChain;
	table(
		table: DrizzleTableDescription,
		columns: Record<string, ColumnChain>,
	): Table;
}

const unknownType = (column: DrizzleColumnDescription, provider: string) =>
	new Error(
		`The Drizzle type "${column.type.fn}" of column "${column.name}" has no ${provider} builder.`,
	);

/** An enum's values as the non-empty tuple Drizzle's builders take. */
function nonEmpty(
	values: readonly string[],
	column: DrizzleColumnDescription,
): [string, ...string[]] {
	const [first, ...rest] = values;
	if (first === undefined) {
		throw new Error(`The enum of column "${column.name}" has no values.`);
	}
	return [first, ...rest];
}

/** The built columns an index names, in index order. */
function indexColumns<C>(
	table: DrizzleTableDescription,
	index: DrizzleIndexDescription,
	built: Record<string, C>,
): [C, ...C[]] {
	const [first, ...rest] = index.on.map((key) => {
		const column = built[key];
		if (!column) {
			throw new Error(
				`Index "${index.name}" names column "${key}", which table "${table.name}" does not have.`,
			);
		}
		return column;
	});
	if (!first) throw new Error(`Index "${index.name}" names no column.`);
	return [first, ...rest];
}

const pgDialect = (schema: PgSchema | undefined): Dialect => ({
	provider: "pg",
	column(column) {
		const { name, type } = column;
		switch (type.fn) {
			case "text":
				return type.enum
					? pgText(name, { enum: nonEmpty(type.enum, column) })
					: pgText(name);
			case "integer":
				return pgInteger(name);
			case "bigint":
				return pgBigint(name, { mode: "number" });
			case "boolean":
				return pgBoolean(name);
			case "timestamp":
				return pgTimestamp(name);
			case "uuid":
				return pgUuid(name);
			case "jsonb":
				return pgJsonb(name);
			default:
				throw unknownType(column, "Postgres");
		}
	},
	table(table, columns) {
		const extra = (built: Record<string, PgColumn>) =>
			table.indexes.map((index) =>
				(index.unique ? pgUniqueIndex : pgIndex)(index.name).on(
					...indexColumns(table, index, built),
				),
			);
		return schema
			? schema.table(table.name, columns, extra)
			: pgTable(table.name, columns, extra);
	},
});

const mysqlDialect: Dialect = {
	provider: "mysql",
	column(column) {
		const { name, type } = column;
		switch (type.fn) {
			case "text":
				return mysqlText(name);
			case "varchar":
				return mysqlVarchar(name, { length: type.length });
			case "int":
				return mysqlInt(name);
			case "bigint":
				return mysqlBigint(name, { mode: "number" });
			case "boolean":
				return mysqlBoolean(name);
			case "timestamp":
				return type.fsp
					? mysqlTimestamp(name, { fsp: type.fsp })
					: mysqlTimestamp(name);
			case "json":
				return mysqlJson(name);
			case "mysqlEnum":
				return mysqlEnum(name, nonEmpty(type.values, column));
			default:
				throw unknownType(column, "MySQL");
		}
	},
	table: (table, columns) =>
		mysqlTable(table.name, columns, (built: Record<string, MySqlColumn>) =>
			table.indexes.map((index) =>
				(index.unique ? mysqlUniqueIndex : mysqlIndex)(index.name).on(
					...indexColumns(table, index, built),
				),
			),
		),
};

const sqliteDialect: Dialect = {
	provider: "sqlite",
	column(column) {
		const { name, type } = column;
		switch (type.fn) {
			case "text":
				if (type.enum) {
					return sqliteText(name, {
						enum: nonEmpty(type.enum, column),
					});
				}
				return type.json
					? sqliteText(name, { mode: "json" })
					: sqliteText(name);
			case "integer":
				return type.mode
					? sqliteInteger(name, { mode: type.mode })
					: sqliteInteger(name);
			default:
				throw unknownType(column, "SQLite");
		}
	},
	table: (table, columns) =>
		sqliteTable(table.name, columns, (built: Record<string, SQLiteColumn>) =>
			table.indexes.map((index) =>
				(index.unique ? sqliteUniqueIndex : sqliteIndex)(index.name).on(
					...indexColumns(table, index, built),
				),
			),
		),
};

function buildColumn(
	dialect: Dialect,
	column: DrizzleColumnDescription,
	tables: Record<string, Record<string, AnyColumn>>,
): ColumnChain {
	const { provider } = dialect;
	let chain = dialect.column(column);
	const call = (method: (() => ColumnChain) | undefined, name: string) => {
		if (!method) {
			throw new Error(
				`Column "${column.name}": the ${provider} builder has no ${name}().`,
			);
		}
		return method.call(chain);
	};
	if (column.array) chain = call(chain.array, "array");
	if (column.generated === "identity") {
		chain = call(
			chain.generatedByDefaultAsIdentity,
			"generatedByDefaultAsIdentity",
		);
	}
	if (column.generated === "autoincrement" && provider === "mysql") {
		chain = call(chain.autoincrement, "autoincrement");
	}
	const columnDefault = column.default;
	if (columnDefault?.kind === "uuid") {
		chain = chain.default(sql`pg_catalog.gen_random_uuid()`);
	} else if (columnDefault?.kind === "now") {
		chain =
			provider === "sqlite"
				? chain.default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
				: call(chain.defaultNow, "defaultNow");
	} else if (columnDefault?.kind === "value") {
		chain = chain.default(columnDefault.value);
	}
	if (column.onUpdate) chain = chain.$onUpdate(column.onUpdate);
	if (column.primaryKey) {
		chain =
			column.generated === "autoincrement" && provider === "sqlite"
				? chain.primaryKey({ autoIncrement: true })
				: chain.primaryKey();
	}
	if (column.notNull) chain = chain.notNull();
	if (column.unique) chain = chain.unique();
	const references = column.references;
	if (references) {
		chain = chain.references(
			() => {
				const target = tables[references.table]?.[references.column];
				if (!target) {
					throw new Error(
						`Column "${column.name}" references "${references.table}.${references.column}", which the schema does not have.`,
					);
				}
				return target;
			},
			{ onDelete: references.onDelete },
		);
	}
	return chain;
}

function buildTable(
	dialect: Dialect,
	table: DrizzleTableDescription,
	tables: Record<string, Record<string, AnyColumn>>,
): Table {
	const columns: Record<string, ColumnChain> = {};
	for (const column of table.columns) {
		columns[column.key] = buildColumn(dialect, column, tables);
	}
	return dialect.table(table, columns);
}

export interface BuildDrizzleSchemaConfig extends Pick<
	DrizzleAdapterConfig,
	"provider" | "usePlural" | "camelCase" | "schemaName" | "arrays"
> {
	/** The tables to build; `getAuthTables(options)` by default. */
	tables?: EntroAuthDBSchema | undefined;
}

export interface BuiltDrizzleSchema<
	Options = EntroAuthOptions,
	Config = BuildDrizzleSchemaConfig,
> {
	/** The tables, by model name: the export names a generated file has. */
	tables: AuthTables<Options, Config>;
	/**
	 * The Relations v2 part for the tables, the generated file's
	 * `authRelations`; empty when no table references another.
	 */
	relations: AuthRelations<Options, Config>;
	/** The Postgres schema the tables live in, when `schemaName` is set. */
	pgSchema: PgSchema | undefined;
}

/**
 * Builds the Drizzle tables and Relations v2 part of the auth schema at run
 * time: the same schema `npx @entro-auth/cli@latest generate` writes to a file,
 * plugin tables, `modelName` / `fieldName` mappings, number or UUID ids and a
 * Postgres `schemaName` included.
 *
 * @example
 * ```ts
 * const { tables, relations } = buildDrizzleSchema(options, { provider: "pg" });
 * const db = drizzle({ client, relations });
 * const adapter = drizzleAdapter(db, {
 * 	provider: "pg",
 * 	schema: { ...tables, relations },
 * });
 * ```
 */
export function buildDrizzleSchema<
	const Options extends EntroAuthOptions,
	const Config extends BuildDrizzleSchemaConfig,
>(options: Options, config: Config): BuiltDrizzleSchema<Options, Config>;
export function buildDrizzleSchema(
	options: EntroAuthOptions,
	config: BuildDrizzleSchemaConfig,
): BuiltDrizzleSchema {
	const description = describeDrizzleSchema({
		options,
		provider: config.provider,
		adapterConfig: config,
		camelCase: config.camelCase,
		tables: config.tables,
	});
	const schema = description.schemaName
		? pgSchema(description.schemaName)
		: undefined;
	const dialect =
		description.provider === "pg"
			? pgDialect(schema)
			: description.provider === "mysql"
				? mysqlDialect
				: sqliteDialect;

	// References resolve lazily, so a table may point at one built after it.
	const columnsByTable: Record<string, Record<string, AnyColumn>> = {};
	const tables: Record<string, Table> = {};
	for (const table of description.tables) {
		const built = buildTable(dialect, table, columnsByTable);
		tables[table.key] = built;
		columnsByTable[table.key] = getColumns(built);
	}

	const relations = defineRelationsPart(tables, (r) => {
		const config: Record<string, Record<string, AnyRelation>> = {};
		for (const [modelName, entries] of description.relations) {
			const modelConfig: Record<string, AnyRelation> = {};
			for (const relation of entries) {
				const source = r[relation.sourceModel];
				const target = r[relation.targetModel];
				const make = r[relation.type][relation.targetModel];
				const from = source?.[relation.fromField];
				const to = target?.[relation.toField];
				if (!make || !from || !to) {
					throw new Error(
						`Relation "${modelName}.${relation.key}" names a table or column the schema does not have.`,
					);
				}
				modelConfig[relation.key] = make({ from, to });
			}
			config[modelName] = modelConfig;
		}
		return config;
	});

	return { tables, relations, pgSchema: schema };
}

/**
 * The Drizzle adapter with the auth schema built from the options, so an
 * application needs no schema file. Drizzle reads relations only when a
 * database is made, so the adapter makes it: `connect` receives the built
 * relations and returns the database, on the application's own driver and
 * client.
 *
 * @example
 * ```ts
 * import { buildDrizzleAdapter } from "@entro-auth/drizzle-adapter/build-schema";
 * import { drizzle } from "drizzle-orm/postgres-js";
 *
 * export const auth = entroAuth({
 * 	database: buildDrizzleAdapter(
 * 		(relations) => drizzle({ client: sql, relations }),
 * 		{ provider: "pg", schemaName: "auth" },
 * 	),
 * });
 * ```
 */
export function buildDrizzleAdapter(
	connect: (relations: BuiltDrizzleSchema["relations"]) => DB,
	config: Omit<DrizzleAdapterConfig, "schema">,
) {
	return (options: EntroAuthOptions) => {
		const { tables, relations } = buildDrizzleSchema(options, config);
		return drizzleAdapter(connect(relations), {
			...config,
			schema: { ...tables, relations },
		})(options);
	};
}
