# Databases and adapters

Snippets come from `docs/content/docs/adapters/*.mdx` and `docs/content/docs/installation.mdx`, except the memory adapter, which has no docs page and is taken from source. Keep connection strings in env (`DATABASE_URL`), not in code.

The schema commands:
- `npx @entro314labs/entro-auth-cli@latest migrate` applies the schema directly. It works only with the built-in Kysely adapter.
- `npx @entro314labs/entro-auth-cli@latest generate` writes a schema file. Without `--output`, it writes a timestamped `.sql` file for Kysely and `./auth-schema.ts` for Drizzle and CapyDB, in the directory you run it from.
- Add `--yes` when there is no terminal to answer the prompt, and `--config <path>` when `auth.ts` is not in a usual location.

## Built-in Kysely: pass the driver directly

### PostgreSQL
Source: `docs/content/docs/adapters/postgresql.mdx`.
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { Pool } from "pg";

export const auth = entroAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL }),
});
```
- **Another schema than `public`**: use the object form with `schemaName`. `migrate` creates the schema when needed. The role must be allowed to create it.
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { PostgresDialect } from "kysely";
import { Pool } from "pg";

export const auth = entroAuth({
  database: {
    dialect: new PostgresDialect({ pool: new Pool({ connectionString: process.env.DATABASE_URL }) }),
    type: "postgres",
    schemaName: "auth",
  },
});
```
- **A shared client that returns timestamps as strings**: set `datesAsStrings: true` in the object form. Otherwise sign-up fails with `FAILED_TO_CREATE_USER`.
- **Joins**: `advanced: { database: { joins: true } }` makes `/get-session` and similar endpoints use one query. The PostgreSQL, MySQL, SQLite, MS SQL and Drizzle pages document it.

### MySQL
Source: `docs/content/docs/adapters/mysql.mdx`.
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { createPool } from "mysql2/promise";

export const auth = entroAuth({
  database: createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    timezone: "Z", // keep: consistent timezone values
  }),
});
```
- Do not turn off mysql2's `CLIENT_FOUND_ROWS` flag. Without it, an update that changes nothing is read as a miss.
### SQLite
Source: `docs/content/docs/adapters/sqlite.mdx`. Pick the driver for the runtime:
```ts
// Node, better-sqlite3
import { entroAuth } from "@entro314labs/entro-auth";
import Database from "better-sqlite3";

export const auth = entroAuth({ database: new Database("database.sqlite") });
```
```ts
// Node 22.5 or later, built-in
import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({ database: new DatabaseSync("database.sqlite") });
```
```ts
// Bun, built-in
import { Database } from "bun:sqlite";
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({ database: new Database("database.sqlite") });
```

### MS SQL
Source: `docs/content/docs/adapters/mssql.mdx`.
- Build a Kysely `MssqlDialect` with `tedious` and `tarn`, and map `DateTime` to `Tedious.TYPES.DateTime2`.
- Pass it as `database: { dialect, type: "mssql" }`.
- Copy the full dialect setup from that page.

### Other Kysely dialects
A Kysely instance or dialect goes in `database: { db, type }` or `database: { dialect, type }`. `type` is one of `"postgres"`, `"mysql"`, `"sqlite"` or `"mssql"` (`packages/kysely-adapter/src/types.ts`). For the list of community dialects, see `docs/content/docs/adapters/other-relational-databases.mdx`.

## Drizzle
Source: `docs/content/docs/adapters/drizzle.mdx`. It needs Drizzle ORM v1 (`drizzle-orm@1.0.0-rc.6` or later) and its Relations v2 API. Drizzle 0.x is not supported.
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { drizzleAdapter } from "@entro314labs/entro-auth/adapters/drizzle";
import { db } from "./database";
import * as schema from "./auth-schema";

export const auth = entroAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }), // or "mysql", "sqlite"
});
```
- `@entro314labs/entro-auth/adapters/drizzle` re-exports `@entro314labs/entro-auth-drizzle-adapter`, so either import works.
- Pass the generated `authRelations` to `drizzle()`, after your own relations:
```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { relations } from "./app-schema"; // your own relations, if any
import { authRelations } from "./auth-schema";

const client = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle({ client, relations: { ...relations, ...authRelations } });
```
  Joins read these relations. If `auth-schema.ts` has no `authRelations` export, run `generate` again.
- Schema: run `npx @entro314labs/entro-auth-cli@latest generate`, then `npx drizzle-kit generate` and `npx drizzle-kit migrate`.
- Table and field names: `usePlural: true`, `user: { modelName: "users" }`, or map the column in the Drizzle table. With `schemaName: "auth"` on PostgreSQL, the generated tables live in that schema.
- To leave Kysely out of the bundle, import `entroAuth` from `@entro314labs/entro-auth/minimal`.

## CapyDB
Source: `docs/content/docs/adapters/capydb.mdx`. Install `@entro314labs/entro-auth-capydb`, `@capydb/drizzle`, `drizzle-orm@rc` and `postgres`.
```ts
import { createDb } from "@capydb/drizzle";
import { entroAuth } from "@entro314labs/entro-auth/minimal";
import { capydbAdapter } from "@entro314labs/entro-auth-capydb";
import * as schema from "./auth-schema";

const db = createDb({ relations: schema.authRelations });

export const auth = entroAuth({
  database: capydbAdapter(db, { schema }),
});
```
- `createDb()` reads `CAPYDB_DATABASE_URL` or `DATABASE_URL`.
- The adapter takes the Drizzle adapter's options except `provider` and `transaction`.
- Schema:
  - Run `npx @entro314labs/entro-auth-cli@latest generate`. `auth.ts` may import `./auth-schema` before the file exists.
  - Then run `drizzle-kit` against the **direct** URL (`DATABASE_DIRECT_URL`). Migrations do not work through the pooler.
- The tables are `user`, `session`, `account` and `verification` in `public`. Use `modelName` when the app already has tables with those names.
- With row-level security on the auth tables, pass `rls: { claims }` or `rls: { context }` and add policies yourself.
- Reads are retried after a scale-to-zero pause; writes are not.
- On Cloudflare Workers, build the client and auth per request with `perRequest` (see [frameworks.md](frameworks.md#cloudflare-workers)).
- `capydbKvStorage()` from `@entro314labs/entro-auth-capydb/kv` is a `secondaryStorage` for sessions and rate-limit counters. It needs `@capydb/kv` and `@upstash/redis`.

## Memory
Source: `packages/memory-adapter/src/memory-adapter.ts` and `packages/entro-auth/src/db/adapter-base.ts`. There is no docs page. Use it for tests and throwaway demos only: everything is lost when the process ends, and each server instance has its own data.
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { memoryAdapter } from "@entro314labs/entro-auth/adapters/memory";

export const auth = entroAuth({
  database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
  emailAndPassword: { enabled: true },
});
```
- Reading a table that has no key in the object throws `Model <name> not found`. Add one empty array per table a plugin adds (for example `twoFactor` for the two-factor plugin). Take the table names from the plugin's docs page or its schema in source.
- There is nothing to migrate.
- Leaving `database` out is not the same. The library then uses an internal memory store **and** turns on stateless sessions in a signed cookie (`session.cookieCache`, `account.storeAccountCookie`). See `docs/content/docs/concepts/session-management.mdx`.
- For automated tests, prefer `getTestInstance()` from `@entro314labs/entro-auth/test`, which uses in-memory SQLite.
