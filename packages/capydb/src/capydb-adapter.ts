import type { AuthContext } from "@capydb/drizzle";
import {
	retryOnPause,
	withAuthContext,
	withSupabaseJwtClaims,
} from "@capydb/drizzle";
import type { EntroAuthOptions } from "@entro-auth/core";
import type { DBAdapter } from "@entro-auth/core/db/adapter";
import type { DrizzleAdapterConfig } from "@entro-auth/drizzle-adapter";
import { drizzleAdapter, runInTransactions } from "@entro-auth/drizzle-adapter";
import type { AnyRelations, SQL } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

/** A CapyDB Drizzle client, as `createDb()` from `@capydb/drizzle` returns it. */
export type CapydbDatabase = PostgresJsDatabase<AnyRelations>;

type Resolvable<T extends object> = T | (() => T);

/**
 * The row-level-security context Entro Auth's own queries run under.
 *
 * - `claims` sets `request.jwt.claims`, for databases whose policies read
 *   `auth.jwt()` / `auth.uid()` (`capydb migrate rls --mode supabase-compat`).
 * - `context` sets the `app.*` settings, for databases converted to the plain
 *   GUC convention.
 *
 * Give a function to compute the value per operation.
 */
export type CapydbRlsConfig =
	| { claims: Resolvable<Record<string, unknown>> }
	| { context: Resolvable<AuthContext> };

export interface CapydbAdapterConfig extends Omit<
	DrizzleAdapterConfig,
	"provider" | "transaction" | "rls"
> {
	/**
	 * Run every auth query inside a transaction that carries this
	 * row-level-security context. Required when the auth tables have row-level
	 * security enabled; leave it out when they do not.
	 *
	 * The context is applied with `set_config(..., true)`, so it cannot outlive
	 * the transaction on the pooled endpoint.
	 */
	rls?: CapydbRlsConfig | undefined;
}

function resolve<T extends object>(value: Resolvable<T>): T {
	return typeof value === "function" ? value() : value;
}

/**
 * Entro Auth database adapter for CapyDB.
 *
 * It is the Drizzle adapter on a `@capydb/drizzle` client, with what a CapyDB
 * cell needs on top:
 *
 * - with `rls`, every operation runs in a transaction that carries the given
 *   row-level-security context, and a core transaction is a single such block
 * - reads, the schema check included, are retried when a scale-to-zero pause cut the connection. Writes
 *   are not, because a write can be applied before the connection drops.
 *
 * Call auth APIs outside your own `withAuthContext` / `withSupabaseJwtClaims`
 * blocks: `@capydb/drizzle` refuses a block opened inside another one.
 *
 * @example
 * ```ts
 * import { createDb } from "@capydb/drizzle";
 * import { capydbAdapter } from "@entro-auth/capydb";
 * import * as schema from "./auth-schema";
 *
 * const db = createDb({ relations: schema.authRelations });
 *
 * export const auth = entroAuth({
 *   database: capydbAdapter(db, {
 *     schema,
 *     rls: { claims: { app_role: "system" } },
 *   }),
 * });
 * ```
 */
export const capydbAdapter = (
	db: CapydbDatabase,
	config: CapydbAdapterConfig,
) => {
	const { rls, ...drizzleConfig } = config;

	const transact: CapydbDatabase["transaction"] = (callback) => {
		if (!rls) return db.transaction(callback);
		return "claims" in rls
			? withSupabaseJwtClaims(db, resolve(rls.claims), callback)
			: withAuthContext(db, resolve(rls.context), callback);
	};
	// Outside a transaction the Drizzle adapter sends one raw query, the schema
	// check's, which only reads.
	const readCatalog = (query: SQL) =>
		retryOnPause(async () => await db.execute(query));
	// The Drizzle adapter opens its transactions through `db.transaction`, so
	// replacing that one member puts every transaction it opens in the context.
	const scopedDb = new Proxy(db, {
		get(target, property) {
			if (property === "transaction") return transact;
			if (property === "execute") return readCatalog;
			const value: unknown = Reflect.get(target, property, target);
			return typeof value === "function" ? value.bind(target) : value;
		},
	});

	const createAdapter = drizzleAdapter(scopedDb, {
		...drizzleConfig,
		provider: "pg",
		transaction: true,
	});

	return (options: EntroAuthOptions): DBAdapter<EntroAuthOptions> =>
		Object.assign(
			runInTransactions(createAdapter(options), {
				transactional: !!rls,
				read: retryOnPause,
			}),
			{
				// A cell's tables are created by an owner role with their row-level
				// security policies, not through the role the adapter connects as.
				getMigrations: undefined,
			},
		);
};
