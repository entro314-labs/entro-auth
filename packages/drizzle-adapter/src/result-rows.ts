import { EntroAuthError } from "@entro-auth/core/error";

/**
 * The rows of a raw query, whichever way the driver answers: `{ rows }`
 * (node-postgres and most HTTP drivers), `[rows, fields]` (mysql2) or the rows
 * themselves (postgres-js, SQLite).
 */
export function resultRows(result: unknown): Record<string, unknown>[] {
	const answer: unknown =
		typeof result === "object" && result !== null && "rows" in result
			? result.rows
			: result;
	const rows: unknown =
		Array.isArray(answer) && Array.isArray(answer[0]) ? answer[0] : answer;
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
