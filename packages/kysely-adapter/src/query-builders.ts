import { sql } from "kysely";
import type { KyselyDatabaseType } from "./types";

/**
 * LIKE with a backslash ESCAPE clause, so a pattern built with
 * {@link escapeLikePattern} finds `%` and `_` as characters. Without regard to
 * case it uses ILIKE on PostgreSQL and LOWER()+LIKE on MySQL, SQLite and MSSQL.
 *
 * SQLite has no default escape character, so the clause is always there. MySQL
 * under the `NO_BACKSLASH_ESCAPES` mode is not supported: it reads the bound
 * backslash as two characters.
 *
 * @see https://www.sqlite.org/lang_expr.html
 */
export function escapedLike(
	columnRef: string,
	pattern: string,
	dbType: KyselyDatabaseType | undefined,
	mode: "sensitive" | "insensitive",
) {
	const column = sql.ref(columnRef);
	const escape = "\\";
	if (mode === "sensitive") {
		return sql<boolean>`${column} LIKE ${pattern} ESCAPE ${escape}`;
	}
	return dbType === "postgres"
		? sql<boolean>`${column} ILIKE ${pattern} ESCAPE ${escape}`
		: sql<boolean>`LOWER(${column}) LIKE LOWER(${pattern}) ESCAPE ${escape}`;
}

/**
 * Escapes the LIKE wildcards in `value`, so that under {@link escapedLike} it
 * stands for its own characters. MSSQL also reads `[` as the start of a
 * character class.
 */
export function escapeLikePattern(value: unknown, dbType?: KyselyDatabaseType) {
	// The backslash first, so the escapes added after it are not escaped again.
	const escaped = String(value)
		.replace(/\\/g, "\\\\")
		.replace(/%/g, "\\%")
		.replace(/_/g, "\\_");
	return dbType === "mssql" ? escaped.replace(/\[/g, "\\[") : escaped;
}

/**
 * Case-insensitive IN for string arrays.
 * Returns { lhs, values } for use with eb(lhs, "in", values).
 */
export function insensitiveIn(columnRef: string, values: string[]) {
	return {
		lhs: sql`LOWER(${sql.ref(columnRef)})`,
		values: values.map((v) => v.toLowerCase()),
	};
}

/**
 * Case-insensitive NOT IN for string arrays.
 */
export function insensitiveNotIn(columnRef: string, values: string[]) {
	return {
		lhs: sql`LOWER(${sql.ref(columnRef)})`,
		values: values.map((v) => v.toLowerCase()),
	};
}

/**
 * Case-insensitive equality for strings.
 * Returns { lhs, value } for use with eb(lhs, "=", value).
 */
export function insensitiveEq(columnRef: string, value: string) {
	return {
		lhs: sql`LOWER(${sql.ref(columnRef)})`,
		value: value.toLowerCase(),
	};
}

/**
 * Case-insensitive inequality for strings.
 */
export function insensitiveNe(columnRef: string, value: string) {
	return {
		lhs: sql`LOWER(${sql.ref(columnRef)})`,
		value: value.toLowerCase(),
	};
}
