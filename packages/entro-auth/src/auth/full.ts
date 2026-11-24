import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import { init } from "../context/init";
import type { Auth } from "../types";
import { createEntroAuth } from "./base";

/**
 * Entro Auth initializer for full mode (with Kysely)
 *
 * @example
 * ```ts
 * import { entroAuth } from "@entro314labs/entro-auth";
 *
 * const auth = entroAuth({
 * 	database: new PostgresDialect({ connection: process.env.DATABASE_URL }),
 * });
 * ```
 *
 * For minimal mode (without Kysely), import from `@entro314labs/entro-auth/minimal` instead
 * @example
 * ```ts
 * import { entroAuth } from "@entro314labs/entro-auth/minimal";
 *
 * const auth = entroAuth({
 *	  database: drizzleAdapter(db, { provider: "pg" }),
 * });
 */
export const entroAuth = <Options extends EntroAuthOptions>(
	options: Options & {},
): Auth<Options> => {
	return createEntroAuth(options, init);
};
