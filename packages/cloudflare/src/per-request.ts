/**
 * How a request gets its auth instance: a connection is opened, the instance
 * is built on it, and the connection is closed when the work is done.
 */
export interface PerRequestConfig<Db, Auth> {
	/** Opens the request's connection. A client that connects on its first query costs nothing until then. */
	open: () => Db;
	/** Builds the auth instance on that connection. */
	build: (db: Db) => Auth;
	/** Closes the connection. Called once per request, also when the work failed. */
	close: (db: Db) => Promise<unknown>;
}

/**
 * Gives every request its own database connection and auth instance.
 *
 * A Worker may not use a socket that another request opened, so a database
 * client created once, at module level, fails as soon as two requests overlap.
 * This returns a function that opens a connection, builds the auth instance on
 * it, runs the work, and closes the connection.
 *
 * @example
 * ```ts
 * import { createDb } from "@capydb/drizzle";
 * import { entroAuth } from "@entro314labs/entro-auth/minimal";
 * import { capydbAdapter } from "@entro314labs/entro-auth-capydb";
 * import { cloudflare, perRequest } from "@entro314labs/entro-auth-cloudflare";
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
	return async (run) => {
		const db = config.open();
		let answer: Awaited<ReturnType<typeof run>>;
		try {
			answer = await run(config.build(db));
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
