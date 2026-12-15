import type { EntroAuthOptions } from "@entro-auth/core";
import type { EntroAuthDBSchema } from "@entro-auth/core/db";
import type { DBAdapterMigrationPlan } from "@entro-auth/core/db/adapter";
import { requiredColumnOnPopulatedTableMessage } from "@entro-auth/core/db/internal";
import { EntroAuthError } from "@entro-auth/core/error";
import { getColumns, getTableName, is, sql, Table } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import { PgAsyncDatabase } from "drizzle-orm/pg-core/async";
import { buildDrizzleSchema } from "./build-drizzle-schema";
import { describeDrizzleSchema } from "./describe-drizzle-schema";
import type { DB, DrizzleAdapterConfig } from "./drizzle-adapter";

/**
 * Statements `migrate` runs: they add a schema, a table, a column, an index or
 * a constraint, and change nothing that exists.
 */
const ADDITIVE_STATEMENT =
	/^\s*(CREATE SCHEMA|CREATE TABLE|CREATE (UNIQUE )?INDEX|ALTER TABLE\s+\S+\s+ADD (COLUMN|CONSTRAINT))\b/i;

/** Statements that remove something the schema no longer has. */
const REMOVAL = /^\s*(DROP\b|ALTER TABLE\s+\S+\s+DROP (COLUMN|CONSTRAINT)\b)/i;

/**
 * Statements about row-level security, which the application or its host
 * (such as a CapyDB cell) sets on the auth tables: the schema never declares
 * it, so drizzle-kit would turn it off.
 */
const ROW_SECURITY =
	/^\s*(ALTER TABLE\s+\S+\s+(ENABLE|DISABLE|FORCE|NO FORCE) ROW LEVEL SECURITY\b|(CREATE|ALTER|DROP) POLICY\b)/i;

/** `ALTER TABLE "s"."t" ALTER COLUMN "c" <change>` as drizzle-kit writes it. */
const ALTER_COLUMN =
	/^\s*ALTER TABLE\s+(?:"(?:[^"]|"")+"\.)?"((?:[^"]|"")+)"\s+ALTER COLUMN\s+"((?:[^"]|"")+)"\s+(.+?);?\s*$/i;

/** Types that hold the same values, so a change between them is left out. */
const TYPE_KINDS: readonly (readonly string[])[] = [
	[
		"timestamp",
		"timestamp without time zone",
		"timestamp with time zone",
		"timestamptz",
	],
	["text", "character varying", "varchar"],
	["integer", "int", "int4"],
	["bigint", "int8"],
	["jsonb", "json"],
	["boolean", "bool"],
];

const kindOf = (type: string) => {
	const name = type
		.toLowerCase()
		.replace(/\(.*\)/, "")
		.trim();
	return TYPE_KINDS.findIndex((kind) => kind.includes(name));
};

/**
 * Whether a statement changes an existing column in a way the built-in
 * migrations also leave as it is: its default, its nullability, or its type
 * for one of the same kind (`timestamptz` for `timestamp`, `varchar` for
 * `text`). Such a column already holds what Entro Auth writes.
 */
function keepsExistingColumn(
	statement: string,
	typeOf: ReadonlyMap<string, string>,
): boolean {
	const match = ALTER_COLUMN.exec(statement);
	if (!match) return false;
	const [, table = "", column = "", change = ""] = match;
	if (/^(SET|DROP) (DEFAULT|NOT NULL)\b/i.test(change)) return true;
	const target = /^SET DATA TYPE\s+(.+?)(\s+USING\b.*)?$/i.exec(change)?.[1];
	const current = typeOf.get(
		`${table.replaceAll('""', '"')}.${column.replaceAll('""', '"')}`,
	);
	if (!target || !current) return false;
	const kind = kindOf(target);
	return kind !== -1 && kind === kindOf(current);
}

/** The rows of a `db.execute` result: node-postgres has `rows`, postgres-js is the array. */
function rowsOf(result: unknown): Record<string, unknown>[] {
	const rows = Array.isArray(result)
		? result
		: typeof result === "object" &&
			  result !== null &&
			  "rows" in result &&
			  Array.isArray(result.rows)
			? result.rows
			: undefined;
	if (!rows) {
		throw new EntroAuthError(
			"The Drizzle database returned a result with no rows Entro Auth can read.",
		);
	}
	return rows.filter(
		(row): row is Record<string, unknown> =>
			typeof row === "object" && row !== null,
	);
}

type DrizzleKitPostgres = typeof import("drizzle-kit/api-postgres");

/**
 * Loads drizzle-kit's Postgres API at run time only. drizzle-kit is optional
 * and pulls in every database driver it knows, so an application's bundler
 * must not follow this import: a literal `import()` would make Next.js bundle
 * drizzle-kit and fail on the drivers the application lacks. A specifier that
 * is computed is left alone by Vite, Rollup and esbuild, and `webpackIgnore`
 * tells webpack and Turbopack the same.
 */
async function importDrizzleKit(): Promise<DrizzleKitPostgres> {
	// Joined at run time so no build step folds it back into a literal.
	const specifier = ["drizzle-kit", "api-postgres"].join("/");
	const drizzleKit: DrizzleKitPostgres = await import(
		/* webpackIgnore: true */ /* @vite-ignore */ specifier
	);
	return drizzleKit;
}

type ConfirmDataLossHint = Extract<
	import("drizzle-kit/api-postgres").Hint,
	{ type: "confirm_data_loss" }
>;

const CONFIRM_KINDS = new Set([
	"table",
	"column",
	"schema",
	"view",
	"primary_key",
	"add_not_null",
	"add_unique",
]);

/** Whether drizzle-kit asks to confirm that something holding data goes. */
function isConfirmDataLossHint(hint: unknown): hint is ConfirmDataLossHint {
	return (
		typeof hint === "object" &&
		hint !== null &&
		"type" in hint &&
		hint.type === "confirm_data_loss" &&
		"kind" in hint &&
		typeof hint.kind === "string" &&
		CONFIRM_KINDS.has(hint.kind) &&
		"entity" in hint &&
		Array.isArray(hint.entity) &&
		hint.entity.every((part) => typeof part === "string")
	);
}

/**
 * The database as drizzle-kit reads it: `pushSchema` takes `execute()` to
 * answer `{ rows }`, as node-postgres does, while postgres-js answers the rows
 * themselves. The proxy keeps the database's class, so it is still recognized
 * as one.
 */
function withRowsResult<T extends PgAsyncDatabase<PgQueryResultHKT>>(db: T): T {
	return new Proxy(db, {
		get(target, property, receiver) {
			if (property !== "execute")
				return Reflect.get(target, property, receiver);
			return async (query: SQL) => ({
				rows: rowsOf(await target.execute(query)),
			});
		},
	});
}

/**
 * Whether a drizzle-kit error asks which of several changes was meant: a
 * table or column that could have been renamed or dropped.
 */
function isMissingHints(error: unknown): error is Error & {
	missingHints: readonly unknown[];
} {
	return (
		error instanceof Error &&
		"code" in error &&
		error.code === "missing_hints" &&
		"missingHints" in error &&
		Array.isArray(error.missingHints)
	);
}

/**
 * Plans the migration of the auth tables on Postgres with drizzle-kit's
 * `pushSchema`, keeping the contract of the Kysely migrations: only additive
 * statements run, a required column without a default is not added to a
 * table that has rows, and tables Entro Auth does not own are left alone.
 *
 * The tables are the application's own where its `schema` has them (so
 * columns it added are kept), and built from the options otherwise.
 */
export async function planDrizzleMigrations(
	db: DB,
	options: EntroAuthOptions,
	config: DrizzleAdapterConfig,
	tables: EntroAuthDBSchema,
): Promise<DBAdapterMigrationPlan> {
	if (config.provider !== "pg") {
		throw new EntroAuthError(
			`Migrations through the Drizzle adapter run on Postgres only. For ${config.provider}, run \`npx @entro-auth/cli@latest generate\` and apply the schema with drizzle-kit.`,
		);
	}
	if (!is(db, PgAsyncDatabase)) {
		throw new EntroAuthError(
			"Migrations through the Drizzle adapter need an asynchronous Postgres Drizzle database, such as one from `drizzle-orm/node-postgres` or `drizzle-orm/postgres-js`.",
		);
	}
	let pushSchema: DrizzleKitPostgres["pushSchema"];
	try {
		({ pushSchema } = await importDrizzleKit());
	} catch (error) {
		throw new EntroAuthError(
			"Migrations through the Drizzle adapter need drizzle-kit 1.0.0-rc.6 or later: install `drizzle-kit` beside `drizzle-orm`.",
			{ cause: error },
		);
	}

	const description = describeDrizzleSchema({
		options,
		provider: "pg",
		adapterConfig: config,
		camelCase: config.camelCase,
		tables,
	});
	const built = buildDrizzleSchema(options, { ...config, tables });
	const ownTables: Record<string, Table> = {};
	for (const [key, builtTable] of Object.entries(built.tables)) {
		const appTable = config.schema?.[key];
		ownTables[key] = is(appTable, Table) ? appTable : builtTable;
	}
	const schemaName = config.schemaName || "public";
	const imports: Record<string, unknown> = { ...ownTables };
	if (built.pgSchema) imports.__entroAuthSchema = built.pgSchema;

	const unsafeChanges: string[] = [];

	// Columns a table that exists is about to get, to refuse a required one
	// without a default when the table has rows, as the Kysely migrations do.
	const existing = rowsOf(
		await db.execute(
			sql`select table_name, column_name, data_type from information_schema.columns where table_schema = ${schemaName}`,
		),
	);
	const columnsByTable = new Map<string, Set<string>>();
	const typeOf = new Map<string, string>();
	for (const row of existing) {
		const table = String(row.table_name);
		const columns = columnsByTable.get(table) ?? new Set<string>();
		columns.add(String(row.column_name));
		columnsByTable.set(table, columns);
		typeOf.set(`${table}.${row.column_name}`, String(row.data_type));
	}
	for (const table of description.tables) {
		const ownTable = ownTables[table.key];
		const presentColumns = ownTable
			? columnsByTable.get(getTableName(ownTable))
			: undefined;
		if (!ownTable || !presentColumns) continue;
		const missing = Object.values(getColumns(ownTable)).filter(
			(column) =>
				!presentColumns.has(column.name) &&
				column.notNull &&
				!column.hasDefault &&
				!column.primary &&
				column.generatedIdentity === undefined,
		);
		if (missing.length === 0) continue;
		const rows = rowsOf(
			await db.execute(sql`select 1 from ${ownTable} limit 1`),
		);
		if (rows.length === 0) continue;
		for (const column of missing) {
			const described = table.columns.find((c) => c.name === column.name);
			const isText =
				described?.type.fn === "text" &&
				!described.type.enum &&
				!described.type.json &&
				!described.array;
			unsafeChanges.push(
				requiredColumnOnPopulatedTableMessage(
					column.name,
					getTableName(ownTable),
					isText,
				),
			);
		}
	}

	let statements: string[] = [];
	const filter = {
		schemas: [schemaName],
		tables: Object.values(ownTables).map((table) => getTableName(table)),
		extensions: [],
		entities: undefined,
	};
	// drizzle-kit asks before dropping what holds data. Those drops are left
	// out below, so the questions are answered yes to learn the rest of the
	// plan; a question about a rename is not answered and refuses the plan.
	const confirmations: ConfirmDataLossHint[] = [];
	for (let round = 0; ; round++) {
		try {
			const push = await pushSchema(
				imports,
				withRowsResult(db),
				filter,
				undefined,
				{ hints: confirmations },
			);
			statements = push.sqlStatements;
			for (const { hint, statement } of push.hints) {
				unsafeChanges.push(
					statement
						? `drizzle-kit: ${hint} It would run: ${statement}`
						: `drizzle-kit: ${hint}`,
				);
			}
			break;
		} catch (error) {
			if (!isMissingHints(error)) throw error;
			const losses = error.missingHints.filter(isConfirmDataLossHint);
			if (losses.length < error.missingHints.length || round > 0) {
				unsafeChanges.push(
					`The auth tables differ from the schema in a way drizzle-kit cannot settle without asking whether something was renamed: ${JSON.stringify(error.missingHints)}. Apply that change with drizzle-kit yourself, then migrate again.`,
				);
				break;
			}
			for (const loss of losses) {
				// drizzle-kit reports why it asks (`reason`) but takes no reason back.
				const answer: unknown = Object.fromEntries(
					Object.entries(loss).filter(([key]) => key !== "reason"),
				);
				if (isConfirmDataLossHint(answer)) confirmations.push(answer);
			}
		}
	}
	// What the schema no longer has stays in the database, and so do the
	// tables' row-level security and policies, and the existing columns'
	// defaults, nullability and a type of the same kind, as
	// with the Kysely migrations: a column of a removed plugin keeps its data,
	// and tables those migrations made (`timestamptz`, their own defaults) can
	// be migrated with the Drizzle adapter.
	const keep = (statement: string) =>
		REMOVAL.test(statement) ||
		ROW_SECURITY.test(statement) ||
		keepsExistingColumn(statement, typeOf);
	const leftAlone = statements.filter(keep);
	statements = statements.filter((statement) => !keep(statement));
	for (const statement of statements) {
		if (!ADDITIVE_STATEMENT.test(statement)) {
			unsafeChanges.push(
				`Not run, because it changes something that exists: ${statement} Migrations only add tables, columns, indexes and constraints; apply this one with drizzle-kit yourself.`,
			);
		}
	}

	return {
		statements,
		unsafeChanges,
		leftAlone,
		async runMigrations() {
			if (unsafeChanges.length) {
				throw new EntroAuthError(
					`The migration was refused, and nothing ran:\n${unsafeChanges.join("\n")}`,
				);
			}
			if (statements.length === 0) return;
			// Postgres changes tables inside a transaction, so a failing statement
			// leaves none of the others applied.
			await db.transaction(async (tx) => {
				for (const statement of statements) {
					await tx.execute(sql.raw(statement));
				}
			});
		},
	};
}
