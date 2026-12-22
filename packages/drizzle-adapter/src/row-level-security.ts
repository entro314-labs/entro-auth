import type { EntroAuthOptions } from "@entro-auth/core";
import { getCurrentDBAdapterAsyncLocalStorage } from "@entro-auth/core/context";
import type {
	DBAdapter,
	DBTransactionAdapter,
} from "@entro-auth/core/db/adapter";
import type { SQL } from "drizzle-orm";
import { sql } from "drizzle-orm";

/**
 * Postgres settings by name, such as `app.role` or `request.jwt.claims`. An
 * object is set as its JSON. `role` switches to that database role, as
 * `SET LOCAL ROLE` does.
 */
export type DrizzleRlsSettings = Record<
	string,
	string | Record<string, unknown>
>;

/** What a policy reads with `current_setting()`, or a function that says it. */
export type DrizzleRlsConfig = DrizzleRlsSettings | (() => DrizzleRlsSettings);

/**
 * The statement that sets the row-level-security settings for the transaction
 * it runs in, or nothing when there are none. `true` makes them local to it, so a pooler that hands the
 * connection to another request does not hand them over with it.
 */
export function rlsStatement(rls: DrizzleRlsConfig): SQL | undefined {
	const settings = typeof rls === "function" ? rls() : rls;
	const assignments = Object.entries(settings).map(
		([name, value]) =>
			sql`set_config(${name}, ${typeof value === "string" ? value : JSON.stringify(value)}, true)`,
	);
	if (!assignments.length) return undefined;
	return sql`select ${sql.join(assignments, sql`, `)}`;
}

/**
 * Makes each operation of an adapter run in a transaction of its own, for a
 * database whose row-level security needs the settings its transactions carry.
 *
 * Inside a transaction core has open, the operation joins it: on a client with
 * one connection a second transaction could never start while the first one
 * waits for it.
 *
 * @internal
 */
export function runInTransactions(
	adapter: DBAdapter<EntroAuthOptions>,
	options: {
		/** `false` runs an operation outside a transaction directly. */
		transactional: boolean;
		/** Runs a read, for an adapter that may repeat one. */
		read?: <R>(operation: () => Promise<R>) => Promise<R>;
	},
): DBAdapter<EntroAuthOptions> {
	type Operation<R> = (
		scoped: DBTransactionAdapter<EntroAuthOptions>,
	) => Promise<R>;
	const direct: DBTransactionAdapter<EntroAuthOptions> = { ...adapter };

	const write = async <R>(operation: Operation<R>): Promise<R> => {
		const storage = await getCurrentDBAdapterAsyncLocalStorage();
		const open = storage.getStore();
		if (open?.isTransactionActive) return operation(open.adapter);
		return options.transactional
			? adapter.transaction(operation)
			: operation(direct);
	};
	const read = <R>(operation: Operation<R>): Promise<R> =>
		options.read ? options.read(() => write(operation)) : write(operation);

	// Assigned in place: core keeps per-adapter state keyed by this object.
	return Object.assign(adapter, {
		findOne: (data) => read((scoped) => scoped.findOne(data)),
		findMany: (data) => read((scoped) => scoped.findMany(data)),
		count: (data) => read((scoped) => scoped.count(data)),
		create: (data) => write((scoped) => scoped.create(data)),
		update: (data) => write((scoped) => scoped.update(data)),
		updateMany: (data) => write((scoped) => scoped.updateMany(data)),
		delete: (data) => write((scoped) => scoped.delete(data)),
		deleteMany: (data) => write((scoped) => scoped.deleteMany(data)),
		consumeOne: (data) => write((scoped) => scoped.consumeOne(data)),
		incrementOne: (data) => write((scoped) => scoped.incrementOne(data)),
	} satisfies Partial<DBAdapter<EntroAuthOptions>>);
}
