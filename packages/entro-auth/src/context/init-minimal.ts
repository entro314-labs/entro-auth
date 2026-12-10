import type { EntroAuthOptions } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { getBaseAdapter } from "../db/adapter-base";
import { createAuthContext } from "./create-context";

export const initMinimal = async (options: EntroAuthOptions) => {
	const adapter = await getBaseAdapter(options, async () => {
		throw new EntroAuthError(
			"Direct database connection requires Kysely. Please use `entro-auth` instead of `entro-auth/minimal`, or provide an adapter (drizzleAdapter, etc.)",
		);
	});

	// Use base context creation
	const ctx = await createAuthContext(adapter, options);

	// Add runMigrations that throws error (migrations require Kysely)
	ctx.runMigrations = async function () {
		throw new EntroAuthError(
			"Migrations are not supported in 'entro-auth/minimal'. Please use 'entro-auth' for migration support.",
		);
	};

	return ctx;
};
