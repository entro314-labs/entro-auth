# Plan: Drizzle v1 as the main database layer

Draft, 2026-12-03. Kysely stays. Each phase is optional, ships alone, and leaves the Kysely paths as they are, so upstream syncs stay cheap: upstream still ships Kysely and a Drizzle 0.x adapter, and the Drizzle v1 adapter here is this fork's own.

## Where things stand

- `packages/drizzle-adapter` is Drizzle ORM v1 only (`>=1.0.0-rc.6`, Relations v2): the runtime adapter, the schema generator the CLI's `generate` uses (it writes TypeScript source), and `findDrizzleSchemaProblems`, the schema check. `packages/capydb` builds on it.
- Kysely does four jobs Drizzle does not do here yet:
  1. **Connecting straight to a database.** `database: pool | sqlite | D1 | bun:sqlite | node:sqlite | { dialect, type } | { db: Kysely }` goes through `db/adapter-kysely.ts` and `packages/kysely-adapter`. Nami, mpath, anasa and Entropost run this way, on postgres-js with `datesAsStrings`.
  2. **Migrations.** `getMigrations` (`packages/entro-auth/src/db/get-migration.ts`) diffs the database against the tables, refuses unsafe changes (`UnsafeMigrationError`), and runs the SQL. `auth.$context.runMigrations()` and the CLI's `migrate` use it; `migrate` tells Drizzle users to run drizzle-kit themselves.
  3. **Tests.** `getTestInstance` runs on Kysely over `node:sqlite`, or Postgres and MySQL with `testWith`.
  4. **Types.** `core/types/init-options.ts` (the `database` option) and `core/types/plugin.ts` (`migrations?: Record<string, Migration>`) name Kysely types.
- What Drizzle v1 rc.6 offers: drivers for node-postgres, postgres-js, mysql2, `node:sqlite`, `bun:sqlite`, D1, Durable Object SQLite, PGlite, node-mssql and more; `drizzle-kit/api-postgres`, `api-mysql` and `api-sqlite` export `generateDrizzleJson`, `generateMigration`, `pushSchema` and `up`. drizzle-kit has no MSSQL API, so MSSQL stays on Kysely.
- Gap: the adapter suites in `packages/test-utils` (basic, joins, transactions, uuid, number ids, case-insensitive, auth flow) were run by upstream's `e2e/adapter`, which this fork strips. Only the CapyDB live contract test runs a suite here; the Drizzle adapter is tested by its own unit tests.

## Phases

### 1. Run the adapter suites against Drizzle

Run `packages/test-utils`' suites against `drizzleAdapter` on `node:sqlite`, Postgres and MySQL (Docker), next to the Kysely runs. Nothing else should move to Drizzle before this is green. Done when each suite passes on the three databases, or each failure is a backlog item.

### 2. Build the Drizzle schema at runtime

Today the generator writes source text. Add `buildDrizzleSchema(options, provider)` to the drizzle adapter, returning table objects (`pgTable`, `mysqlTable`, `sqliteTable`) and Relations v2 relations from `getAuthTables`, with plugin tables, `modelName`/`fieldName` mappings, a Postgres schema (`auth`) and number or UUID ids. Phases 3 to 5 need it. Done when the built schema and the generated file give the same `generateDrizzleJson` snapshot for each test configuration, and `findDrizzleSchemaProblems` finds nothing.

### 3. Migrations through drizzle-kit

Let `runMigrations()` and the CLI's `migrate` work with the Drizzle adapter: diff the database against the built schema with `drizzle-kit/api-*` and apply the statements, keeping `getMigrations`' contract: a dry run that lists them, refusing a required column with no default on a table with rows, and leaving tables it does not own alone (check how `pushSchema` handles `schemaFilter` and tables outside the auth schema). `generate` keeps writing the schema file for applications that run drizzle-kit themselves. Done when `migrate` on a Drizzle config creates and then updates a Postgres, MySQL and SQLite database, and refuses the unsafe case with the same message as Kysely.

### 4. Connect straight to a database through Drizzle

Add `drizzleAdapter.fromClient(client, { provider })` (name to settle), which wraps a raw postgres-js, pg, mysql2, `node:sqlite`, `bun:sqlite` or D1 client in the matching Drizzle driver with the built schema, so an application needs no schema file. Check what `datesAsStrings` did for postgres-js (`date-columns.ts` already converts dates for Drizzle). Done when each of the four applications that run on Kysely today has a branch that runs on it, its tests pass, and a sign-in, a session refresh and a two-factor step work against a copy of its database.

### 5. Tests on Drizzle

`getTestInstance({ adapter: "drizzle" })` beside `testWith`, on `node:sqlite` by default. Run the main package's suite on both for a while; make Drizzle the default only when both are green.

### 6. Deeper integration

- Export the auth tables so an application can relate its own tables to `user` and `organization` in its `defineRelations` and query across them with Relations v2.
- Typed `additionalFields` on the built tables, so the application's Drizzle types match `auth.$Infer`.
- Row-level security through the adapter, as `packages/capydb` does with `rls`, for any Postgres database.
- The schema check at start-up on by default for Drizzle (it costs one introspection).

### 7. Kysely optional (only if wanted)

Make `/minimal` the default entry, Kysely an optional peer, and point direct connections at phase 4. This is the only phase that breaks existing applications (the four above), and it makes syncs more expensive because upstream keeps Kysely in the main package. MSSQL would remain Kysely-only.

## For the owner to decide

- Phase 3: `push`-style migrations from `migrate`, or generated migration files the application keeps (drizzle-kit's `generateMigration`)? Push matches what `migrate` does with Kysely today; files suit applications that review SQL.
- Phase 4: move the four Kysely applications, or leave them where they are?
- Phase 7: is dropping Kysely a goal, given the sync cost and MSSQL?
