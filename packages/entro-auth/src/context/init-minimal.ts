import type { EntroAuthOptions } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { getBaseAdapter } from "../db/adapter-base";
import { runAdapterMigrations } from "../db/adapter-migrations";
import { createAuthContext } from "./create-context";

export const initMinimal = async (options: EntroAuthOptions) => {
	const adapter = await getBaseAdapter(options, async () => {
		throw new EntroAuthError(
			"Direct database connection requires Kysely. Please use `entro-auth` instead of `entro-auth/minimal`, or provide an adapter (drizzleAdapter, etc.)",
		);
	});

	// Use base context creation
	const ctx = await createAuthContext(adapter, options);

	// Migrations run through an adapter that migrates itself; the Kysely
	// migrations are not part of `entro-auth/minimal`.
	ctx.runMigrations = async function () {
		// An adapter that migrates the database itself, such as Drizzle on Postgres.
		if (adapter.getMigrations) {
			await runAdapterMigrations(adapter.getMigrations);
			return;
		}
		throw new EntroAuthError(
			"Migrations in 'entro-auth/minimal' run only through an adapter that migrates the database itself, such as the Drizzle adapter on Postgres. Use 'entro-auth' for the built-in migrations of a direct database connection.",
		);
	};

	return ctx;
};
