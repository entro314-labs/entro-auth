import { EntroAuthError } from "@entro-auth/core/error";
import { getAdapter } from "../db/adapter-kysely";
import { runAdapterMigrations } from "../db/adapter-migrations";
import { getMigrations } from "../db/get-migration";
import type { EntroAuthOptions } from "../types";
import { createAuthContext } from "./create-context";

export const init = async (options: EntroAuthOptions) => {
	const adapter = await getAdapter(options);

	// Use base context creation
	const ctx = await createAuthContext(adapter, options);

	// Add runMigrations with Kysely support
	ctx.runMigrations = async function () {
		// An adapter that migrates the database itself, such as Drizzle on Postgres.
		if (adapter.getMigrations) {
			await runAdapterMigrations(adapter.getMigrations);
			return;
		}
		// only run migrations if database is provided and it's not an adapter
		if (!options.database || "updateMany" in options.database) {
			throw new EntroAuthError(
				"Database is not provided or it's an adapter. Migrations are only supported with a database instance.",
			);
		}
		const { runMigrations } = await getMigrations(options);
		await runMigrations();
	};

	return ctx;
};
