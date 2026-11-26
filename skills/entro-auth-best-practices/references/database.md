# Entro Auth databases, adapters and schema

Source of truth: `docs/content/docs/adapters/`, `docs/content/docs/concepts/database.mdx`, `docs/content/docs/concepts/cli.mdx` and `docs/content/docs/guides/cloudflare.mdx`.

## Pick the adapter
| Database | How to pass it | Schema command |
| --- | --- | --- |
| PostgreSQL | `new Pool(...)` from `pg`, or `{ dialect: new PostgresDialect(...), type: "postgres" }` | migrate or generate |
| MySQL | `createPool(...)` from `mysql2/promise` | migrate or generate |
| SQLite | `better-sqlite3`, `DatabaseSync` from `node:sqlite`, or `bun:sqlite` | migrate or generate |
| MS SQL | `{ dialect: new MssqlDialect(...), type: "mssql" }` (Kysely, `tedious`, `tarn`) | migrate or generate |
| Other Kysely dialects (D1, Neon, libSQL, PlanetScale and more) | the Kysely dialect | migrate or generate (D1: programmatic) |
| Drizzle ORM v1 | `drizzleAdapter(db, { provider: "pg" \| "mysql" \| "sqlite", schema })` | generate, then `drizzle-kit` |
| CapyDB | `capydbAdapter(db, { schema })` on `createDb()` from `@capydb/drizzle` | generate, then `drizzle-kit` against the direct URL |
| Your own | see `docs/content/docs/guides/create-a-db-adapter.mdx` | your tooling |

Drizzle: install `@entro314labs/entro-auth-drizzle-adapter` (the main package re-exports it as `@entro314labs/entro-auth/adapters/drizzle`). It needs `drizzle-orm` 1.0.0-rc.6 or later; Drizzle 0.x is not supported. Pass the generated `authRelations` to `drizzle({ relations })` after your own relations.

PostgreSQL in a non-default schema: set `database.schemaName`, or the connection's `search_path`. `migrate` honors both.

```ts
import { entroAuth } from "@entro314labs/entro-auth/minimal";
import { drizzleAdapter } from "@entro314labs/entro-auth-drizzle-adapter";
import { db } from "./database";
import * as schema from "./auth-schema";

export const auth = entroAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
});
```

## migrate vs generate
- `npx @entro314labs/entro-auth-cli@latest migrate`: built-in Kysely adapter only. Compares the live database with the schema your config needs (core plus plugins plus `additionalFields`) and creates what is missing.
- `npx @entro314labs/entro-auth-cli@latest generate`: Drizzle schema file for Drizzle and CapyDB, or an SQL file for Kysely holding only what the database lacks. Review it, then apply with your migration tool. Options: `--config`, `--output`, `--yes`, `--adapter` and `--dialect` (Drizzle can generate without a connection), `--if-not-exists` (Kysely on PostgreSQL).
- `npx @entro314labs/entro-auth-cli@latest check schema`: verifies the schema can hold what Entro Auth writes. Kysely reads the live database; Drizzle reads the schema object and cannot tell whether migrations ran.
- Order on deploy: apply the schema, then deploy the code. With the default runtime check (`advanced.database.validateSchema`), requests fail until the columns exist.
- The CLI needs an exported `auth` instance. A per-request setup (Workers) gives the CLI its own file that builds the same config on a client that never connects, and passes `--config` to it.

## Programmatic migrations
Where the CLI cannot reach the database (Cloudflare D1, some serverless platforms), Kysely setups can run:

```ts
import { getMigrations } from "@entro314labs/entro-auth/db/migration";
import { auth } from "./auth";

const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
if (toBeCreated.length > 0 || toBeAdded.length > 0) {
  await runMigrations();
}
```

Protect or remove any HTTP route that triggers this. It does not work with the Drizzle adapter.

## Core tables
`user`, `session`, `account`, `verification`, plus plugin tables (and `rateLimit` with database rate limiting). Rename with `user.modelName` / `fields`, extend with `additionalFields`. Recommended indexes from `docs/content/docs/guides/optimizing-for-performance.mdx`: user `email`; account `userId`; session `userId`, `token`; verification `identifier`.

## Secondary storage
Implement `SecondaryStorage` (`get`, `getAndDelete`, `increment`, `set`, `delete`) and pass it as `secondaryStorage`. Sessions, verification values and rate-limit counters go there; prefix your keys. `capydbKvStorage()` from `@entro314labs/entro-auth-capydb/kv` is a ready implementation on CapyDB K/V and works beside any adapter. Cloudflare Workers KV is eventually consistent and has no atomic increment, so it does not qualify.

## Cloudflare Workers and pooled connections
A Worker cannot reuse one request's socket in another. A module-scope instance on `postgres`, a `pg` or `mysql2` pool (Hyperdrive included) fails once two requests overlap. Either use a driver that queries over HTTP, or build per request:

```ts
import { createDb } from "@capydb/drizzle";
import { entroAuth } from "@entro314labs/entro-auth/minimal";
import type { CapydbDatabase } from "@entro314labs/entro-auth-capydb";
import { capydbAdapter } from "@entro314labs/entro-auth-capydb";
import { cloudflare, perRequest } from "@entro314labs/entro-auth-cloudflare";
import * as schema from "./auth-schema";

export const build = (db: CapydbDatabase) =>
  entroAuth({ database: capydbAdapter(db, { schema }), plugins: [cloudflare()] });

export const withAuth = perRequest({
  open: () => createDb({ relations: schema.authRelations }),
  build,
  close: (db) => db.$client.end({ timeout: 5 }),
});

// in the fetch handler
// const response = await withAuth((auth) => auth.handler(request));
```

Keep frequent requests off the database: `session.cookieCache`, `jwt({ disableSettingJwtHeader: true })` if you do not read `set-auth-jwt`, and `rateLimit.customRules` with `"/get-session": false`.
