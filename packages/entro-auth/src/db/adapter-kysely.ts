import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import type { DBAdapter } from "@entro314labs/entro-auth-core/db/adapter";
import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
import { getBaseAdapter } from "./adapter-base";

export async function getAdapter(
	options: EntroAuthOptions,
): Promise<DBAdapter<EntroAuthOptions>> {
	return getBaseAdapter(options, async (opts) => {
		const { createKyselyAdapter, kyselyAdapter } =
			await import("../adapters/kysely-adapter");
		const { kysely, databaseType, transaction, datesAsStrings } =
			await createKyselyAdapter(opts);
		if (!kysely) {
			throw new EntroAuthError("Failed to initialize database adapter");
		}
		return kyselyAdapter(kysely, {
			type: databaseType || "sqlite",
			debugLogs:
				opts.database && "debugLogs" in opts.database
					? opts.database.debugLogs
					: false,
			transaction,
			datesAsStrings,
		})(opts);
	});
}
