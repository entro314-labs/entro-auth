import type { EntroAuthOptions } from "@entro-auth/core";
import { getAuthTables } from "@entro-auth/core/db";
import type { DBAdapter } from "@entro-auth/core/db/adapter";
import { logger } from "@entro-auth/core/env";
import type { MemoryDB } from "@entro-auth/memory-adapter";

export async function getBaseAdapter(
	options: EntroAuthOptions,
	handleDirectDatabase: (
		options: EntroAuthOptions,
	) => Promise<DBAdapter<EntroAuthOptions>>,
): Promise<DBAdapter<EntroAuthOptions>> {
	let adapter: DBAdapter<EntroAuthOptions>;

	if (!options.database) {
		const tables = getAuthTables(options);
		const memoryDB = Object.keys(tables).reduce<MemoryDB>((acc, key) => {
			acc[key] = [];
			return acc;
		}, {});
		const { memoryAdapter } = await import("@entro-auth/memory-adapter");
		adapter = memoryAdapter(memoryDB)(options);
	} else if (typeof options.database === "function") {
		adapter = options.database(options);
	} else {
		adapter = await handleDirectDatabase(options);
	}

	// patch for 1.3.x to ensure we have a transaction function in the adapter
	if (!adapter.transaction) {
		logger.warn(
			"Adapter does not correctly implement transaction function, patching it automatically. Please update your adapter implementation.",
		);
		adapter.transaction = async (cb) => {
			return cb(adapter);
		};
	}

	return adapter;
}
