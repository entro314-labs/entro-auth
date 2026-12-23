# Plan: Drizzle v1 as the main database layer

Draft, 2026-12-03; decisions 2026-12-08 at the end. Kysely stays for now. Each phase is optional, ships alone, and leaves the Kysely paths as they are, so upstream syncs stay cheap: upstream still ships Kysely and a Drizzle 0.x adapter, and the Drizzle v1 adapter here is this fork's own.

## Where things stand

- `packages/drizzle-adapter` is Drizzle ORM v1 only (`>=1.0.0-rc.6`, Relations v2): the runtime adapter, the schema generator the CLI's `generate` uses (it writes TypeScript source), and `findDrizzleSchemaProblems`, the schema check. `packages/capydb` builds on it.
- Kysely does four jobs Drizzle does not do here yet:
  1. **Connecting straight to a database.** `database: pool | sqlite | D1 | bun:sqlite | node:sqlite | { dialect, type } | { db: Kysely }` goes through `db/adapter-kysely.ts` and `packages/kysely-adapter`. Nami, mpath, anasa and Entropost run this way, on postgres-js with `datesAsStrings`.
  2. **Migrations.** `getMigrations` (`packages/entro-auth/src/db/get-migration.ts`) diffs the database against the tables, refuses unsafe changes (`UnsafeMigrationError`), and runs the SQL. `auth.$context.runMigrations()` and the CLI's `migrate` use it; `migrate` tells Drizzle users to run drizzle-kit themselves.
  3. **Tests.** `getTestInstance` runs on Kysely over `node:sqlite`, or Postgres and MySQL with `testWith`.
  4. **Types.** `core/types/init-options.ts` (the `database` option) and `core/types/plugin.ts` (`migrations?: Record<string, Migration>`) name Kysely types.
- What Drizzle v1 rc.6 offers: drivers for node-postgres, postgres-js, mysql2, `node:sqlite`, `bun:sqlite`, D1, Durable Object SQLite, PGlite, node-mssql and more; `drizzle-kit/api-postgres` exports `generateDrizzleJson`, `generateMigration`, `pushSchema` and `up`; in rc.6 (the newest on 2026-12-15) `api-mysql` and `api-sqlite` export only `startStudioServer`, so MySQL and SQLite migrations go through the `drizzle-kit` CLI, which a Worker cannot run. drizzle-kit has no MSSQL API, so MSSQL stays on Kysely.
- The adapter suites in `packages/test-utils` run against the Drizzle adapter in `test/adapter/drizzle` (phase 1), and against CapyDB in its live contract test.

## Phases

### 1. Run the adapter suites against Drizzle (done 2026-12-15)

`test/adapter/drizzle/{sqlite,pg,mysql}.test.ts`, 468 tests each, green; the two skips and the one failure found (`transaction: true` on synchronous SQLite drivers) are in BACKLOG.md under "Drizzle adapter suites". They import the built packages: run `pnpm turbo run build --filter=@entro-auth/test-utils... --filter=@entro-auth/drizzle-adapter...` first, then `pnpm vitest run --project @entro-auth-test/test test/adapter/drizzle` from the root with `docker compose up -d postgres mysql`.


Run `packages/test-utils`' suites against `drizzleAdapter` on `node:sqlite`, Postgres and MySQL (Docker), next to the Kysely runs. Nothing else should move to Drizzle before this is green. Done when each suite passes on the three databases, or each failure is a backlog item.

### 2. Build the Drizzle schema at runtime (done 2026-12-15)

`buildDrizzleSchema(options, { provider, usePlural, camelCase, schemaName })` from `@entro-auth/drizzle-adapter/build-schema` returns `{ tables, relations, pgSchema }`. The generator and the builder both start from `describeDrizzleSchema` (tables, columns, indexes and relations as plain data), so they cannot drift; the generator's output is byte-identical to before across 60 configurations. `test/adapter/drizzle/build-schema.test.ts` compares the built and generated Drizzle objects (columns, types, defaults, indexes, foreign keys, relations) for the three dialects, five option sets with real plugins and four adapter configurations, and runs the adapter's schema check on the built schema; the adapter suites now run on the built schema. In place of `generateDrizzleJson`, which exists for Postgres only, the comparison reads Drizzle's own table configs, which works for all three.


Today the generator writes source text. Add `buildDrizzleSchema(options, provider)` to the drizzle adapter, returning table objects (`pgTable`, `mysqlTable`, `sqliteTable`) and Relations v2 relations from `getAuthTables`, with plugin tables, `modelName`/`fieldName` mappings, a Postgres schema (`auth`) and number or UUID ids. Phases 3 to 5 need it. Done when the built schema and the generated file give the same `generateDrizzleJson` snapshot for each test configuration, and `findDrizzleSchemaProblems` finds nothing.

### 3. Migrations through drizzle-kit (Postgres done 2026-12-15)

Owner's choice (2026-12-15): Postgres first. Adapters may now plan their own migration (`getMigrations` on the adapter, in core); the Drizzle adapter has one on Postgres (`src/migrate.ts`), and `runMigrations()` (also in `/minimal`) and the CLI's `migrate` use it. It runs drizzle-kit's `pushSchema` filtered to the auth tables of the configured Postgres schema, with the app's own tables from `schema` where it has them and built ones otherwise, and keeps the Kysely contract: only `CREATE SCHEMA/TABLE/INDEX`, `ADD COLUMN` and `ADD CONSTRAINT` run, in one transaction; a required column without a default on a populated table is refused with the same message (now `requiredColumnOnPopulatedTableMessage` in core); `DROP`s of what the schema no longer has are left out and listed (`leftAlone`), as Kysely never drops; any other change, drizzle-kit hint or rename question refuses the plan. drizzle-kit asks before dropping data, so those questions are answered yes to learn the rest of the plan (the drops are left out anyway). drizzle-kit reads `execute().rows`, which postgres-js does not return, so it gets a proxy of the database that does. The CapyDB adapter turns `getMigrations` off: a cell's tables are made by an owner role with their RLS policies. MySQL and SQLite stay as they were (generate + drizzle-kit), since drizzle-kit 1.0.0-rc.6 has no programmatic API for them. The "generated files" choice is the existing path (`generate`, then `drizzle-kit generate`). `test/adapter/drizzle/migrate.test.ts` covers it on node-postgres and postgres-js.

Not yet looked at: a database created by the Kysely migrations (phase 4's four applications) may differ from the Drizzle schema in types, defaults and constraint names; `migrate` will refuse those differences, so phase 4 needs a look at what drizzle-kit reports against a copy of each database first.


Let `runMigrations()` and the CLI's `migrate` work with the Drizzle adapter: diff the database against the built schema with `drizzle-kit/api-*` and apply the statements, keeping `getMigrations`' contract: a dry run that lists them, refusing a required column with no default on a table with rows, and leaving tables it does not own alone (check how `pushSchema` handles `schemaFilter` and tables outside the auth schema). `generate` keeps writing the schema file for applications that run drizzle-kit themselves. Done when `migrate` on a Drizzle config creates and then updates a Postgres, MySQL and SQLite database, and refuses the unsafe case with the same message as Kysely.

### 4. Connect straight to a database through Drizzle

Library part done 2026-12-15: `buildDrizzleAdapter(connect, config)` in `@entro-auth/drizzle-adapter/build-schema` (the application passes `(relations) => drizzle({ client, relations })`, so the adapter imports no driver and the main entry stays light). The suites run through it on postgres-js with the tables in schema `auth` (`test/adapter/drizzle/postgres-js.test.ts`). Drizzle v1's postgres-js driver only sets the client's date serializers, so sharing the application's client is safe and `datesAsStrings` has no Drizzle counterpart to carry.

Add `drizzleAdapter.fromClient(client, { provider })` (name to settle), which wraps a raw postgres-js, pg, mysql2, `node:sqlite`, `bun:sqlite` or D1 client in the matching Drizzle driver with the built schema, so an application needs no schema file. Check what `datesAsStrings` did for postgres-js (`date-columns.ts` already converts dates for Drizzle). Done when each of the four applications that run on Kysely today has a branch that runs on it, its tests pass, and a sign-in, a session refresh and a two-factor step work against a copy of its database.

### 5. Tests on Drizzle

`getTestInstance({ adapter: "drizzle" })` beside `testWith`, on `node:sqlite` by default. Run the main package's suite on both for a while; make Drizzle the default only when both are green.

### 6. Deeper integration

- Export the auth tables so an application can relate its own tables to `user` and `organization` in its `defineRelations` and query across them with Relations v2. Done 2026-12-23: `buildDrizzleSchema` returns typed tables (`src/typed-tables.ts`); `test/adapter/drizzle/app-relations.test.ts`. The `relations` part it returns is typed too (`src/typed-relations.ts`), except the second of two foreign keys to one table, whose relation is named by the order of the fields.
- Typed `additionalFields` on the built tables. Done 2026-12-23. They match the generated file's types and not `auth.$Infer`, which drops `returned: false` fields and types JSON otherwise; `test/adapter/drizzle/typed-tables.test.ts` compares the two.
- Row-level security through the adapter, as `packages/capydb` does with `rls`, for any Postgres database. Done 2026-12-23: `rls` on `drizzleAdapter` (`src/row-level-security.ts`), whose per-operation transactions CapyDB now uses too; `test/adapter/drizzle/rls.test.ts`.
- The schema check at start-up on by default for Drizzle (it costs one introspection). Done 2026-12-23: once the schema object has everything, one catalog query compares the database with it (`src/database-check.ts`); `test/adapter/drizzle/database-check.test.ts`.

### 7. Kysely optional (only if wanted)

Make `/minimal` the default entry, Kysely an optional peer, and point direct connections at phase 4. This is the only phase that breaks existing applications (the four above), and it makes syncs more expensive because upstream keeps Kysely in the main package. MSSQL would remain Kysely-only.

## Owner's decisions (2026-12-08)

- Phase 3: both. `migrate` pushes by default; generated migration files the application keeps are the other choice.
- Phase 4: move the four Kysely applications to Drizzle.
- Phase 7: dropping Kysely is a goal, eventually.
