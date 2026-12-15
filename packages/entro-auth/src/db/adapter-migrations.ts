import type { DBAdapter } from "@entro-auth/core/db/adapter";
import { EntroAuthError } from "@entro-auth/core/error";

/**
 * Thrown when a migration refuses a change it cannot make safely, such as a
 * required column with no default value on a populated table. Distinct from
 * the plain {@link EntroAuthError} thrown for index-definition conflicts, so
 * callers can tell the two apart without matching on message text.
 */
export class UnsafeMigrationError extends EntroAuthError {}

/**
 * Runs the migration an adapter plans for itself (`getMigrations`), refusing
 * it as a whole when the plan names an unsafe change.
 *
 * @throws {UnsafeMigrationError} when the plan has unsafe changes; nothing
 * runs then.
 */
export async function runAdapterMigrations(
	getMigrations: NonNullable<DBAdapter["getMigrations"]>,
): Promise<void> {
	const plan = await getMigrations();
	if (plan.unsafeChanges.length) {
		throw new UnsafeMigrationError(plan.unsafeChanges.join("\n"));
	}
	await plan.runMigrations();
}
