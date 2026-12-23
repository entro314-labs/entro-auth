import type { EntroAuthOptions } from "@entro-auth/core";
import type { SchemaFinding } from "@entro-auth/core/db/internal";
import { getExpectedSchema } from "@entro-auth/core/db/internal";
import { EntroAuthError } from "@entro-auth/core/error";
import type { SQL } from "drizzle-orm";
import {
	getTableColumns,
	getTableName,
	getTableUniqueName,
	is,
	sql,
	Table,
} from "drizzle-orm";
import type { DB, DrizzleAdapterConfig } from "./drizzle-adapter";
import { resultRows } from "./result-rows";

type Provider = DrizzleAdapterConfig["provider"];

/** Postgres cuts longer names. */
const POSTGRES_NAME_LENGTH = 63;

/** Whether the database takes the raw query the check reads the catalog with. */
export function canReadDatabase(db: DB, provider: Provider): boolean {
	return typeof db[provider === "sqlite" ? "all" : "execute"] === "function";
}

interface TableAddress {
	/** Unset when the connection's default schema or search path decides. */
	schema: string | undefined;
	name: string;
}

function addressOf(table: Table): TableAddress {
	const name = getTableName(table);
	// The unique name is `schema.name`, or the name alone without a schema.
	const schema = getTableUniqueName(table).slice(0, -(name.length + 1));
	return { schema: schema || undefined, name };
}

const list = (values: readonly string[]) =>
	sql.join(
		values.map((value) => sql`${value}`),
		sql`, `,
	);

/**
 * One row per column of the tables: table, schema, column, whether an insert
 * has to give it, and whether the table is the one its bare name finds. As text,
 * since drivers differ on booleans.
 */
function catalogQuery(provider: Provider, tables: TableAddress[]): SQL {
	const names = list([...new Set(tables.map(({ name }) => name))]);
	const schemas = [...new Set(tables.flatMap(({ schema }) => schema ?? []))];
	if (provider === "pg") {
		const inSchema = schemas.length
			? sql` or n.nspname in (${list(schemas)})`
			: sql``;
		// `pg_catalog` shows every table to every role; `information_schema`
		// hides those the role has no rights on.
		return sql`select c.relname::text as "table", n.nspname::text as "schema", a.attname::text as "column", case when a.attnotnull and not a.atthasdef and a.attidentity = '' then 'yes' else 'no' end as "required", case when pg_catalog.pg_table_is_visible(c.oid) then 'yes' else 'no' end as "visible" from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace join pg_catalog.pg_attribute a on a.attrelid = c.oid where c.relkind in ('r', 'p', 'v', 'f') and a.attnum > 0 and not a.attisdropped and c.relname in (${names}) and (pg_catalog.pg_table_is_visible(c.oid)${inSchema})`;
	}
	if (provider === "mysql") {
		const inSchema = schemas.length
			? sql` or table_schema in (${list(schemas)})`
			: sql``;
		return sql`select table_name as \`table\`, table_schema as \`schema\`, column_name as \`column\`, case when is_nullable = 'NO' and column_default is null and extra not like '%auto_increment%' and extra not like '%GENERATED%' then 'yes' else 'no' end as \`required\`, case when table_schema = database() then 'yes' else 'no' end as \`visible\` from information_schema.columns where table_name in (${names}) and (table_schema = database()${inSchema})`;
	}
	// The name filter keeps D1 off its own tables, which it lets nobody read.
	return sql`select m.name as "table", '' as "schema", c.name as "column", case when c."notnull" = 1 and c.dflt_value is null and c.hidden = 0 then 'yes' else 'no' end as "required", 'yes' as "visible" from sqlite_master m join pragma_table_xinfo(m.name) c where m.type in ('table', 'view') and lower(m.name) in (${list(tables.map(({ name }) => name.toLowerCase()))})`;
}

interface CatalogColumn {
	table: string;
	schema: string;
	column: string;
	required: boolean;
	visible: boolean;
}

function toCatalogColumn(row: Record<string, unknown>): CatalogColumn {
	const { table, schema, column, required, visible } = row;
	if (
		typeof table !== "string" ||
		typeof schema !== "string" ||
		typeof column !== "string"
	) {
		throw new EntroAuthError(
			"The schema check could not read this Drizzle driver's rows. Set `advanced.database.validateSchema` to `false` to run without it.",
		);
	}
	return {
		table,
		schema,
		column,
		required: required === "yes",
		visible: visible === "yes",
	};
}

/**
 * Compares the live database with the Drizzle tables Entro Auth uses, once
 * `findDrizzleSchemaProblems` finds nothing wrong with those.
 *
 * Every column of the Drizzle table has to exist, one the application added
 * included, because Drizzle names them all in its queries. A column only the
 * database has must accept an insert that leaves it out.
 */
export async function findDatabaseProblems(
	db: DB,
	provider: Provider,
	schema: Record<string, unknown>,
	options: EntroAuthOptions,
	usePlural?: boolean | undefined,
): Promise<SchemaFinding[]> {
	const tables = Object.entries(
		getExpectedSchema(options, { usePlural }),
	).flatMap(([key, { disableMigrations }]) => {
		const table = schema[key];
		return !disableMigrations && is(table, Table)
			? [{ table, address: addressOf(table) }]
			: [];
	});
	if (tables.length === 0) return [];

	const query = catalogQuery(
		provider,
		tables.map(({ address }) => address),
	);
	const catalog = resultRows(
		await (provider === "sqlite" ? db.all(query) : db.execute(query)),
	).map(toCatalogColumn);

	// SQLite ignores the case of names. MySQL does for columns, and for tables
	// on some systems.
	const fold = (name: string) =>
		provider === "pg"
			? name.slice(0, POSTGRES_NAME_LENGTH)
			: name.toLowerCase();

	const findings: SchemaFinding[] = [];
	for (const { table, address } of tables) {
		const label = address.schema
			? `${address.schema}.${address.name}`
			: address.name;
		const actual = catalog.filter(
			(column) =>
				fold(column.table) === fold(address.name) &&
				(address.schema === undefined
					? column.visible
					: fold(column.schema) === fold(address.schema)),
		);
		if (actual.length === 0) {
			findings.push({ kind: "missing-table", table: label });
			continue;
		}
		const present = new Set(actual.map(({ column }) => fold(column)));
		const known = new Set<string>();
		for (const { name } of Object.values(getTableColumns(table))) {
			known.add(fold(name));
			if (!present.has(fold(name))) {
				findings.push({ kind: "missing-column", table: label, column: name });
			}
		}
		for (const { column, required } of actual) {
			if (required && !known.has(fold(column))) {
				findings.push({
					kind: "unexpected-required-column",
					table: label,
					column,
				});
			}
		}
	}
	return findings;
}
