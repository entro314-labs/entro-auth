import { EntroAuthError } from "@entro-auth/core/error";

/**
 * The rows of a raw query, whichever way the driver answers: `{ rows }`
 * (node-postgres and most HTTP drivers), `[rows, fields]` (mysql2) or the rows
 * themselves (postgres-js, SQLite).
 *
 * Rows given as arrays of values are returned as they are, not taken for
 * `[rows, fields]`, so the caller sees that they have no names.
 */
export function resultRows(result: unknown): Record<string, unknown>[] {
	const answer: unknown =
		typeof result === "object" && result !== null && "rows" in result
			? result.rows
			: result;
	const first: unknown = Array.isArray(answer) ? answer[0] : undefined;
	const rows: unknown =
		Array.isArray(first) &&
		(first.length === 0 || (typeof first[0] === "object" && first[0] !== null))
			? first
			: answer;
	if (!Array.isArray(rows)) {
		throw new EntroAuthError(
			"The Drizzle database returned a result with no rows Entro Auth can read.",
		);
	}
	return rows.filter(
		(row): row is Record<string, unknown> =>
			typeof row === "object" && row !== null,
	);
}
