import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
import { getBaseAdapter } from "../db/adapter-base";
import { createAuthContext } from "./create-context";

export const initMinimal = async (options: EntroAuthOptions) => {
	const adapter = await getBaseAdapter(options, async () => {
		throw new EntroAuthError(
			"Direct database connection requires Kysely. Please use `@entro314labs/entro-auth` instead of `@entro314labs/entro-auth/minimal`, or provide an adapter (drizzleAdapter, prismaAdapter, etc.)",
		);
	});

	// Without Kysely, we can't detect database type, so always return "unknown"
	const getDatabaseType = (_database: EntroAuthOptions["database"]) =>
		"unknown";

	// Use base context creation
	const ctx = await createAuthContext(adapter, options, getDatabaseType);

	// Add runMigrations that throws error (migrations require Kysely)
	ctx.runMigrations = async function () {
		throw new EntroAuthError(
			"Migrations are not supported in '@entro314labs/entro-auth/minimal'. Please use '@entro314labs/entro-auth' for migration support.",
		);
	};

	return ctx;
};
