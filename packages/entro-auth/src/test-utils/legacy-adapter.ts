import type { EntroAuthOptions } from "@entro-auth/core";
import type { DBAdapter } from "@entro-auth/core/db/adapter";
import { createAdapterFactory } from "@entro-auth/core/db/adapter";
import { memoryAdapter } from "../adapters/memory-adapter";

/**
 * A database adapter as one written before `consumeOne` and `incrementOne`
 * existed: it has neither, so the adapter factory falls back to a look
 * followed by a guarded `updateMany` or `deleteMany`.
 *
 * @param aroundUpdateMany Runs each `updateMany`, and answers for it.
 */
export function adapterWithoutAtomicMethods(
	aroundUpdateMany: (
		write: () => Promise<number>,
		query: Parameters<DBAdapter["updateMany"]>[0],
		database: DBAdapter<EntroAuthOptions>,
	) => Promise<number> = (write) => write(),
) {
	const database = memoryAdapter({
		user: [],
		session: [],
		account: [],
		verification: [],
		twoFactor: [],
	});
	return (options: EntroAuthOptions) => {
		const native = database(options);
		return createAdapterFactory({
			config: { adapterId: "legacy-memory" },
			adapter: () => ({
				create: ({ model, data }) =>
					native.create({ model, data, forceAllowId: true }),
				findOne: ({ model, where, select }) =>
					native.findOne({ model, where, select }),
				findMany: async <T>({
					model,
					where,
					limit,
					offset,
					sortBy,
					select,
				}: Parameters<DBAdapter["findMany"]>[0]) =>
					(await native.findMany({
						model,
						where,
						limit,
						offset,
						sortBy,
						select,
					})) as T[],
				update: ({ model, where, update }) =>
					native.update({
						model,
						where,
						update: update as Record<string, unknown>,
					}),
				updateMany: (query) =>
					aroundUpdateMany(() => native.updateMany(query), query, native),
				delete: native.delete,
				deleteMany: native.deleteMany,
				count: native.count,
			}),
		})(options);
	};
}
