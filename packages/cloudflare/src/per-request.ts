import type { SchemaCheck } from "@entro-auth/core/db/internal";
import { runtimeSchemaCheckFor } from "@entro-auth/core/db/internal";
import { isRecord } from "@entro-auth/core/utils/is-record";

/**
 * How a request gets its auth instance: a connection is opened, the instance
 * is built on it, and the connection is closed when the work is done.
 */
export interface PerRequestConfig<Db, Auth> {
	/**
	 * Opens the request's connection. A client that connects on its first query costs nothing until then.
	 *
	 * Every call has to reach the same database: the schema check counts for all
	 * of them once it passed. Use one `perRequest` for each database.
	 */
	open: () => Db;
	/** Builds the auth instance on that connection. */
	build: (db: Db) => Auth;
	/** Closes the connection. Called once per request, also when the work failed. */
	close: (db: Db) => Promise<unknown>;
}

/** The schema check an auth instance runs before its first query, if any. */
async function schemaCheckOf(auth: unknown): Promise<SchemaCheck | undefined> {
	if (!isRecord(auth) || !("$context" in auth)) return undefined;
	let context: unknown;
	try {
		context = await auth.$context;
	} catch {
		// The work awaits the same context and is the one to report this.
		return undefined;
	}
	return isRecord(context) && isRecord(context.adapter)
		? runtimeSchemaCheckFor(context.adapter)
		: undefined;
}

/**
 * Gives every request its own database connection and auth instance.
 *
 * A Worker may not use a socket that another request opened, so a database
 * client created once, at module level, fails as soon as two requests overlap.
 * This returns a function that opens a connection, builds the auth instance on
 * it, runs the work, and closes the connection.
 *
 * The schema check runs until it passes once, not for every instance: the pass
 * is kept for as long as the returned function is, which at module level is the
 * life of the isolate. A mismatch is not kept, so a migration is enough to
 * recover.
 *
 * @example
 * ```ts
 * import { createDb } from "@capydb/drizzle";
 * import { entroAuth } from "entro-auth/minimal";
 * import { capydbAdapter } from "@entro-auth/capydb";
 * import { cloudflare, perRequest } from "@entro-auth/cloudflare";
 * import * as schema from "./auth-schema";
 *
 * export const withAuth = perRequest({
 *   open: () => createDb({ relations: schema.authRelations }),
 *   build: (db) =>
 *     entroAuth({
 *       database: capydbAdapter(db, { schema }),
 *       plugins: [cloudflare()],
 *     }),
 *   close: (db) => db.$client.end({ timeout: 5 }),
 * });
 *
 * // In the route:
 * const response = await withAuth((auth) => auth.handler(request));
 * ```
 */
export function perRequest<Db, Auth>(
	config: PerRequestConfig<Db, Auth>,
): <T>(run: (auth: Auth) => Promise<T>) => Promise<T> {
	// Only this is shared between requests. It is no I/O, so a Worker may.
	let schemaPassed = false;
	return async (run) => {
		const db = config.open();
		let answer: Awaited<ReturnType<typeof run>>;
		try {
			const auth = config.build(db);
			const schemaCheck = await schemaCheckOf(auth);
			if (schemaPassed) schemaCheck?.assumeClean?.();
			try {
				answer = await run(auth);
			} finally {
				schemaPassed ||= schemaCheck?.isClean?.() ?? false;
			}
		} catch (error) {
			// The work's failure is the one to report. A close that fails as
			// well would otherwise take its place.
			await config.close(db).catch(() => {});
			throw error;
		}
		await config.close(db);
		return answer;
	};
}
