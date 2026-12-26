# @better-auth/drizzle-adapter

## 2.5.0

### Patch Changes

- 642de57: The generated Drizzle schema no longer imports `uniqueIndex` when no table uses it. This happened when a plugin's field was both `unique` and `index`, which is written as a unique column, and it failed linters and TypeScript projects that refuse unused imports.

## 2.4.0

### Patch Changes

- 222e1d9: `incrementOne` now counts from 0 when the counter holds no value. On SQL databases `NULL + 1` is `NULL`, so a nullable counter that was never written stayed empty however often it was incremented. For two-factor this meant the account lockout never triggered for a row created before `failedVerificationCount` existed: every wrong code left the count empty. A guard on the counter, such as `count > 0`, still does not match an empty one. The shared adapter suite checks this.

## 2.3.0

### Minor Changes

- a4bf143: The schema check on the Drizzle and CapyDB adapters now reads the database too, so a migration that was not applied is named before the first request instead of failing in the middle of a sign-in. It used to look at your Drizzle schema object only.
  
  **Before you upgrade:** if a table Entro Auth uses lacks a column your Drizzle schema has, or has a required column without a default that the schema does not have, every request now fails until the database is changed. Run `npx @entro-auth/cli@latest check schema` against the database first. That command now needs a connection for Drizzle.
  
  The check is one catalog query on the first use of each instance.
- 36e1659: `string[]` and `number[]` fields that Drizzle keeps in a JSON column now have their type. On MySQL, SQLite, and Postgres with `arrays: "json"`, such a column was `unknown`; `generate` now writes `.$type<string[]>()` or `.$type<number[]>()` on it, and the tables from `buildDrizzleSchema` have the same types. The columns in the database do not change, so regenerating the schema gives no migration.
- fc68beb: The Drizzle adapter works with row-level security on the auth tables of any Postgres database. `rls` names the settings your policies read, such as `{ "app.role": "auth" }` or `{ "request.jwt.claims": { role: "service_role" } }`, or a database `role` to switch to. Every query then runs in a transaction that carries them, and they end with it, so a pooled connection does not pass them on.
- cdcb71d: The relations `buildDrizzleSchema` returns are now typed, so `db.query.user.findMany({ with: { sessions: true } })` knows its result, plugin tables included. They have the types of the generated file's `authRelations`. As with the tables, they come from the type of the options: options typed as `EntroAuthOptions` give any relations, as before. When a table has two foreign keys to the same table, the second one's relation is not in the types. A misspelled relation or table name in a query on these relations, which compiled before, is now a type error.
- 476bc14: The tables `buildDrizzleSchema` returns are now typed like those of a generated schema file, with the columns of the core, your plugins and your `additionalFields`. Your own tables can reference them, join them and query across them without a generated file. Before, each was a plain Drizzle `Table`. The types come from the type of the options, so write them with `satisfies EntroAuthOptions`; options typed as `EntroAuthOptions` give plain `Table`s, as before.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

## 2.0.0

### Patch Changes

- 1762cc3: On PostgreSQL, `consumeOne` no longer deletes and returns a row whose `where` stopped matching while it waited on a concurrent write. It now consumes the next matching row instead, or returns `null`.
- 2976640: `drizzleAdapter` now refuses `transaction: true` at start-up on Drizzle's synchronous SQLite drivers (`node:sqlite`, better-sqlite3, `bun:sqlite`, Durable Object SQLite, Expo). Those drivers commit as soon as the transaction callback returns, before the adapter's writes run, so the option never rolled anything back. If you set it on one of them, remove it or set it to `false`; nothing else changes.
- Updated dependencies [b758948]
- Updated dependencies [2ebbd8c]
- Updated dependencies [fdc7a80]
- Updated dependencies [e24c357]
- Updated dependencies [d7b0a34]
- Updated dependencies [3ae34a2]
- Updated dependencies [e97398a]
- Updated dependencies [cf67965]
- Updated dependencies [6653cc7]
- Updated dependencies [5259950]
- Updated dependencies [2ebbd8c]
- Updated dependencies [2f6503b]
  - @entro-auth/core@2.0.0

## 1.10.5

No changes in this release.

## 1.10.4

No changes in this release.

## 1.10.3

### Patch Changes

- 99e248e: `migrate` and `runMigrations()` through the Drizzle adapter leave row-level security and policies on the auth tables as they are. The schema never declares them, so drizzle-kit planned to turn row-level security off, and the whole migration was refused for any database that enables it.

## 1.10.2

No changes in this release.

## 1.10.1

### Patch Changes

- c76f0cd: The Drizzle adapter takes `arrays: "json"` to store `string[]` and `number[]` fields as `jsonb` on Postgres, as the built-in migrations of a direct database connection made them. Without it, an application moved from a direct connection to `buildDrizzleAdapter` wrote those fields as JSON strings, which broke the OAuth provider's client registration. The default stays native arrays, as `generate` writes them.
- c76f0cd: An application that has `drizzle-kit` installed builds again with the Drizzle adapter 1.10. The adapter's migrations loaded drizzle-kit with an import Next.js followed, so the build bundled drizzle-kit and failed on the database drivers it names; it is now loaded only when migrations run.
- da53a7e: `migrate` and `runMigrations()` through the Drizzle adapter now work on tables the built-in Kysely migrations made. An existing column's default, its nullability and a type of the same kind (`timestamptz` where the Drizzle schema says `timestamp`) are left as they are and listed, as the built-in migrations do, instead of refusing the whole migration. A change to a type of another kind is still refused. The Drizzle adapter docs now say that tables from a direct database connection need `camelCase: true`.

## 1.10.0

### Minor Changes

- 5577632: `buildDrizzleAdapter((relations) => drizzle({ client, relations }), { provider })` from `@entro-auth/drizzle-adapter/build-schema` makes the Drizzle adapter with the auth schema built from your options: no schema file, and your own driver and client. Use it in place of a direct database connection through Kysely.
- 375a739: `buildDrizzleSchema(options, { provider })` from `@entro-auth/drizzle-adapter/build-schema` builds the auth tables and their Relations v2 part as Drizzle objects at run time, so an application can use the Drizzle adapter without a generated schema file. It builds the same schema `npx @entro-auth/cli@latest generate` writes, including plugin tables, renamed models and fields, number or UUID ids, plural table names, camelCase names and a Postgres `schemaName`.
- 0fd5388: `npx @entro-auth/cli@latest migrate` and `runMigrations()` now work with the Drizzle adapter on PostgreSQL. With `drizzle-kit` installed, they create the auth tables, columns and indexes the database is missing, in one transaction, and keep the built-in migrations' rules: only additions run, a required column without a default is not added to a table with rows, what the auth tables no longer have stays in the database, and other tables are left alone. `runMigrations()` now also works in `entro-auth/minimal` with such an adapter. On MySQL and SQLite, apply the schema with drizzle-kit as before.

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

## 1.8.0

### Minor Changes

- c7a7926: Generate non-nullable Drizzle Relations v2 columns for fields whose `required` flag is omitted. Regenerating existing schemas may require a nullability migration. Backfill existing `NULL` values before applying `NOT NULL` constraints.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- 2c4874c: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.
- 5ee1a1b: Error messages, the error page and the CLI link to `https://auth.entro314.com`. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.

## 1.8.0-rc.14

### Patch Changes

- 5812277: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- e57df15: Error messages, the error page and the CLI link to this fork's site, `https://auth.entro314.com`, instead of better-auth.com. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.

## 1.8.0-rc.12

No changes in this release.

## 1.8.0-rc.11

No changes in this release.

## 1.8.0-rc.10

No changes in this release.

## 1.8.0-rc.9

No changes in this release.

## 1.8.0-rc.8

No changes in this release.

## 1.8.0-rc.7

No changes in this release.

## 1.8.0-rc.6

No changes in this release.

## 1.8.0-rc.5

No changes in this release.

## 1.8.0-rc.4

No changes in this release.

## 1.8.0-rc.3

No changes in this release.

## 1.8.0-rc.2

No changes in this release.

## 1.8.0-rc.1

No changes in this release.

## 1.8.0-beta.15

No changes in this release.

## 1.8.0-beta.14

No changes in this release.

## 1.8.0-beta.13

No changes in this release.

## 1.8.0-beta.12

## 1.8.0-beta.11

## 1.8.0-beta.10

## 1.8.0-beta.9

## 1.8.0-beta.8

## 1.8.0-beta.7

## 1.8.0-beta.6

## 1.8.0-beta.5

## 1.8.0-beta.4

## 1.8.0-beta.3

## 1.8.0-beta.2

## 1.8.0-beta.1

### Minor Changes

- [#11836](https://github.com/better-auth/better-auth/pull/11836) [`c7a7926`](https://github.com/better-auth/better-auth/commit/c7a7926fd2b36c972d74d70a248da3c267b762bf) Thanks [@bytaesu](https://github.com/bytaesu)! - Generate non-nullable Drizzle Relations v2 columns for fields whose `required` flag is omitted. Regenerating existing schemas may require a nullability migration. Backfill existing `NULL` values before applying `NOT NULL` constraints.

## 1.8.0-beta.0

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.0

## 1.7.27

## 1.7.26

## 1.7.25

## 1.7.24

## 1.7.23

## 1.7.22

### Patch Changes

- [#12333](https://github.com/better-auth/better-auth/pull/12333) [`6536174`](https://github.com/better-auth/better-auth/commit/6536174213f63a8d544cd0d018659515bab5f8ad) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `getSession` failing with "Failed to get session" when a `user.additionalFields` entry references a table outside the Better Auth schema, including with database joins enabled on Drizzle and Prisma. Join resolution now matches `references.model` against schema keys only.

## 1.7.21

## 1.7.20

## 1.7.19

## 1.7.18

## 1.7.17

## 1.7.16

### Patch Changes

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - On MySQL with `generateId: "serial"`, the default adapter now uses the ID returned by the insert to retrieve the created row correctly on connection pools. Existing lookup fallbacks are preserved when Drizzle does not return a generated ID.

## 1.7.15

## 1.7.14

## 1.7.13

## 1.7.12

## 1.7.11

## 1.7.10

## 1.7.9

## 1.7.8

### Patch Changes

- [#11512](https://github.com/better-auth/better-auth/pull/11512) [`4175b34`](https://github.com/better-auth/better-auth/commit/4175b34a8f70d5abb542ac7fc205dc42f564c03a) Thanks [@bytaesu](https://github.com/bytaesu)! - Align the installed `@better-auth/utils` version with `better-call` while accepting `^0.4.2 || ^0.5.0` across official package peers.

- [#11731](https://github.com/better-auth/better-auth/pull/11731) [`0cfe07d`](https://github.com/better-auth/better-auth/commit/0cfe07dccd5046308b4e957603cbd6d0918dca2c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Drizzle schemas that store dates in string columns now work: `timestamp({ mode: "string" })`, MySQL `datetime({ mode: "string" })`, and SQLite `text()`, including on Cloudflare D1. Before, the adapter passed a JavaScript `Date` to those columns. Drivers such as postgres-js, better-sqlite3 and D1 rejected it, so email sign-up, social sign-in and session refresh failed. Filtering on those columns, for example when listing sessions, failed the same way. Better Auth now writes these dates as UTC text and reads a value without a time zone as UTC.

  If your server's time zone is not UTC and you use node-postgres or mysql2 with a string column that has no time zone, existing rows were written in the server's local time. They now read back shifted by the server's UTC offset, so sessions and verification codes created before the upgrade can expire early or late. Schemas generated by the CLI use date columns and are unaffected.

## 1.7.7

### Patch Changes

- [#11331](https://github.com/better-auth/better-auth/pull/11331) [`35d7cd3`](https://github.com/better-auth/better-auth/commit/35d7cd389220f99cfc98ac699e6a42b48313a740) Thanks [@gitmotion](https://github.com/gitmotion)! - Drizzle `incrementOne` now rejects updates when a concurrent write makes the original `where` condition false. This prevents stale updates and counter limits from being exceeded on PostgreSQL. Both the default adapter and `relations-v2` retain the single-row limit.

## 1.7.6

### Patch Changes

- [#11333](https://github.com/better-auth/better-auth/pull/11333) [`631ac29`](https://github.com/better-auth/better-auth/commit/631ac296a55ccecf51a7995e89a3e528a5f782da) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve logical model identity when a custom model name matches another schema key.

## 1.7.5

### Patch Changes

- [#11263](https://github.com/better-auth/better-auth/pull/11263) [`e18bc83`](https://github.com/better-auth/better-auth/commit/e18bc83172dca1804f0c5c3eff41d65e2849c557) Thanks [@bytaesu](https://github.com/bytaesu)! - Defer Drizzle relation metadata access until a relational query runs, preserving lazy database initialization during application builds.

## 1.7.4

### Patch Changes

- [#11213](https://github.com/better-auth/better-auth/pull/11213) [`b905bfe`](https://github.com/better-auth/better-auth/commit/b905bfe3d97de3c88fc31f7f2820531702df583e) Thanks [@bytaesu](https://github.com/bytaesu)! - Run schema validation for the Drizzle Relations v2 adapter, including configurations that provide only relations, so schema mismatches are reported during initialization.

## 1.7.3

### Patch Changes

- [#11179](https://github.com/better-auth/better-auth/pull/11179) [`352d012`](https://github.com/better-auth/better-auth/commit/352d012bd54e613782bf4af22aae24443541c77c) Thanks [@bytaesu](https://github.com/bytaesu)! - Validate Drizzle schema objects and generated Prisma client models during initialization, including in production, and report mismatches with guidance for fixing them. These checks do not query the database and cannot detect unapplied migrations.

  For Prisma clients whose model metadata omits nullability, `auth generate` reports required fields that Better Auth never writes by reading the existing Prisma schema. Set `advanced.database.validateSchema: false` to disable runtime validation.

## 1.7.2

### Patch Changes

- [#10859](https://github.com/better-auth/better-auth/pull/10859) [`ea77118`](https://github.com/better-auth/better-auth/commit/ea77118d4e00f69ddffed4fb42dfedc08594ea9e) Thanks [@bytaesu](https://github.com/bytaesu)! - Reject missing Drizzle schema fields before building compound `where` clauses, preventing malformed SQL when an application schema is out of date.

- [#10941](https://github.com/better-auth/better-auth/pull/10941) [`5aea9f7`](https://github.com/better-auth/better-auth/commit/5aea9f77284dfb7b187e8e7bec0cebd4b8834123) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent one-to-one joins from failing in Drizzle Relations v1 and v2 when `usePlural` is enabled. Resolve generated and legacy relation keys from Drizzle runtime metadata, including Relations v2 setups without an adapter schema.

## 1.7.1

## 1.7.0

### Minor Changes

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

- [#7169](https://github.com/better-auth/better-auth/pull/7169) [`5d38b13`](https://github.com/better-auth/better-auth/commit/5d38b138c3c73eb06fe247ef6631c66e86ccc92b) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add a `schemaName` option to the Drizzle Relations v2 adapter config. When set on PostgreSQL, schema generation now emits a `pgSchema("...")` namespace and uses namespaced table definitions (for example, `authSchema.user(...)`), matching the v1 CLI generator behavior.

- [#9489](https://github.com/better-auth/better-auth/pull/9489) [`ea06c5a`](https://github.com/better-auth/better-auth/commit/ea06c5a71f448dfc600f1c2f7b0de732730c79cd) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add a new `@better-auth/drizzle-adapter/relations-v2` entry point for projects using Drizzle Relations v2. The schema generator now emits relations using `defineRelationsPart` so the generated auth schema can be merged alongside your app's relations without changing your database structure.

- [#10359](https://github.com/better-auth/better-auth/pull/10359) [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Database joins have moved out of `experimental` into a stable option at `advanced.database.joins` (default: `false`).

  If you previously set `experimental: { joins: true }`, update your config to:

  ```ts
  advanced: {
    database: {
      joins: true,
    },
  }
  ```

  Adapters that support native joins use them when enabled. If an adapter cannot return joined data for a query, Better Auth falls back to additional queries and combines the results. Drizzle and Prisma users should ensure their schema includes the required relations (`npx auth@latest generate`).

### Patch Changes

- [#10770](https://github.com/better-auth/better-auth/pull/10770) [`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Export the generated `pgSchema` binding so drizzle-kit can emit `CREATE SCHEMA` for custom PostgreSQL namespaces.

## 1.7.0-rc.6

### Patch Changes

- [#10770](https://github.com/better-auth/better-auth/pull/10770) [`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Export the generated `pgSchema` binding so drizzle-kit can emit `CREATE SCHEMA` for custom PostgreSQL namespaces.

## 1.7.0-rc.5

## 1.7.0-rc.4

## 1.7.0-rc.3

## 1.7.0-rc.2

### Minor Changes

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

- [#7169](https://github.com/better-auth/better-auth/pull/7169) [`5d38b13`](https://github.com/better-auth/better-auth/commit/5d38b138c3c73eb06fe247ef6631c66e86ccc92b) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add a `schemaName` option to the Drizzle Relations v2 adapter config. When set on PostgreSQL, schema generation now emits a `pgSchema("...")` namespace and uses namespaced table definitions (for example, `authSchema.user(...)`), matching the v1 CLI generator behavior.

- [#10359](https://github.com/better-auth/better-auth/pull/10359) [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Database joins have moved out of `experimental` into a stable option at `advanced.database.joins` (default: `false`).

  If you previously set `experimental: { joins: true }`, update your config to:

  ```ts
  advanced: {
    database: {
      joins: true,
    },
  }
  ```

  Adapters that support native joins use them when enabled. If an adapter cannot return joined data for a query, Better Auth falls back to additional queries and combines the results. Drizzle and Prisma users should ensure their schema includes the required relations (`npx auth@latest generate`).

## 1.7.0-rc.1

## 1.7.0-rc.0

## 1.7.0-beta.10

### Minor Changes

- [#9489](https://github.com/better-auth/better-auth/pull/9489) [`ea06c5a`](https://github.com/better-auth/better-auth/commit/ea06c5a71f448dfc600f1c2f7b0de732730c79cd) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add a new `@better-auth/drizzle-adapter/relations-v2` entry point for projects using Drizzle Relations v2. The schema generator now emits relations using `defineRelationsPart` so the generated auth schema can be merged alongside your app's relations without changing your database structure.

## 1.7.0-beta.9

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.9

## 1.7.0-beta.8

### Patch Changes

- Updated dependencies [[`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c)]:
  - @better-auth/core@1.7.0-beta.8

## 1.7.0-beta.7

### Patch Changes

- Updated dependencies [[`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0)]:
  - @better-auth/core@1.7.0-beta.7

## 1.7.0-beta.6

### Patch Changes

- Updated dependencies [[`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9)]:
  - @better-auth/core@1.7.0-beta.6

## 1.7.0-beta.5

### Patch Changes

- Updated dependencies [[`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f)]:
  - @better-auth/core@1.7.0-beta.5

## 1.7.0-beta.4

## 1.6.30

### Patch Changes

- Updated dependencies [[`07c1718`](https://github.com/better-auth/better-auth/commit/07c17189f58502bf038e5f22766f8a99df60ac99)]:
  - @better-auth/core@1.6.30

## 1.6.29

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.29

## 1.6.28

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.28

## 1.6.27

### Patch Changes

- Updated dependencies [[`2ae491e`](https://github.com/better-auth/better-auth/commit/2ae491eac3ece50839a0eb2d4f868c4deedac67b)]:
  - @better-auth/core@1.6.27

## 1.6.26

### Patch Changes

- Updated dependencies [[`a30e274`](https://github.com/better-auth/better-auth/commit/a30e274b5daed6057086d76b91d17abfa02196d7)]:
  - @better-auth/core@1.6.26

## 1.6.25

### Patch Changes

- Updated dependencies [[`0ffd1fb`](https://github.com/better-auth/better-auth/commit/0ffd1fb28d44a8266d62791cd4c97e263444d03b)]:
  - @better-auth/core@1.6.25

## 1.6.24

### Patch Changes

- Updated dependencies [[`6758231`](https://github.com/better-auth/better-auth/commit/6758231905d2e86a7b3f058dd05c17ba739aa80f), [`54fab08`](https://github.com/better-auth/better-auth/commit/54fab084469a27257e66a0814523ebac7145ef5d), [`c4d1dda`](https://github.com/better-auth/better-auth/commit/c4d1ddaa952eab7edfec942fab223f35798518ab)]:
  - @better-auth/core@1.6.24

## 1.6.23

### Patch Changes

- [#10257](https://github.com/better-auth/better-auth/pull/10257) [`930b260`](https://github.com/better-auth/better-auth/commit/930b260cfd402e9f8886719a3ced503b9ceff7f6) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `updateMany` and `deleteMany` reporting 0 affected rows on Cloudflare D1 and on the postgres-js / bun-sql drivers.

- Updated dependencies []:
  - @better-auth/core@1.6.23

## 1.6.22

### Patch Changes

- Updated dependencies [[`8bd43d9`](https://github.com/better-auth/better-auth/commit/8bd43d9d8312fd9ddbfb8fb5c827cf0a0e55132d)]:
  - @better-auth/core@1.6.22

## 1.6.21

### Patch Changes

- Updated dependencies [[`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a), [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86), [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de), [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055)]:
  - @better-auth/core@1.6.21

## 1.6.20

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.20

## 1.6.19

### Patch Changes

- [#10081](https://github.com/better-auth/better-auth/pull/10081) [`0895993`](https://github.com/better-auth/better-auth/commit/08959936d29de8a37d469e42d9077859b643d6b3) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Password reset tokens now work with the Drizzle MySQL adapter after they are consumed during reset.

  Adapter auth-flow tests now cover password reset and replay rejection, and wrapped adapters exercise their native single-use consume and guarded increment behavior when available.

- Updated dependencies [[`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63), [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246)]:
  - @better-auth/core@1.6.19

## 1.6.18

### Patch Changes

- Updated dependencies [[`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c)]:
  - @better-auth/core@1.6.18

## 1.6.17

### Patch Changes

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Counter updates on the memory, Kysely, Drizzle, Prisma, and MongoDB adapters (used for rate limiting and API-key usage limits) are now atomic on the default configuration, where adapter transactions are not enabled. Each adapter implements `incrementOne` natively as a single statement.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `updateMany` now returns the number of rows it affected, as the adapter contract specifies.

- Updated dependencies [[`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`1dbf5bb`](https://github.com/better-auth/better-auth/commit/1dbf5bb59de5d628f0d07d5e846eba8287b831d7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7)]:
  - @better-auth/core@1.6.17

## 1.6.16

### Patch Changes

- Updated dependencies [[`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15)]:
  - @better-auth/core@1.6.16

## 1.6.15

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.15

## 1.6.14

### Patch Changes

- Updated dependencies [[`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - @better-auth/core@1.6.14

## 1.6.13

### Patch Changes

- Updated dependencies [[`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - @better-auth/core@1.7.0-beta.4

## 1.7.0-beta.3

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.3

## 1.7.0-beta.2

### Patch Changes

- [#9165](https://github.com/better-auth/better-auth/pull/9165) [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - chore(adapters): require patched `drizzle-orm` and `kysely` peer versions

  Narrows the `drizzle-orm` peer to `^0.45.2` and the `kysely` peer to `^0.28.14`. Both new ranges track the minor line that carries the vulnerability fix and nothing newer, so the adapters only advertise support for versions that have actually been tested against. Consumers on older ORM releases see an install-time warning and can upgrade alongside the adapter; the peer is marked optional, so installs do not hard-fail.

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.2

## 1.7.0-beta.1

## 1.6.10

### Patch Changes

- Updated dependencies [[`2220a6d`](https://github.com/better-auth/better-auth/commit/2220a6d6c25ebd24c8568131636389dc0c12f82b)]:
  - @better-auth/core@1.6.10

## 1.6.9

### Patch Changes

- Updated dependencies [[`815ecf6`](https://github.com/better-auth/better-auth/commit/815ecf62b6f6c5bf656ab55da393ce63d7eed0a6)]:
  - @better-auth/core@1.6.9

## 1.6.8

### Patch Changes

- Updated dependencies [[`9aa8e63`](https://github.com/better-auth/better-auth/commit/9aa8e63de84549634216e13e407cf6d8aa61acc3)]:
  - @better-auth/core@1.6.8

## 1.6.7

### Patch Changes

- Updated dependencies [[`307196a`](https://github.com/better-auth/better-auth/commit/307196a405e067f4a863de2ed68528e8d4bdc162), [`4a180f0`](https://github.com/better-auth/better-auth/commit/4a180f0b0c084c59e7b006058d3fdbd8542face5), [`4f373ee`](https://github.com/better-auth/better-auth/commit/4f373eed8a42e02460dbd2ee9973b9493cea04eb)]:
  - @better-auth/core@1.6.7

## 1.6.6

### Patch Changes

- Updated dependencies [[`b5742f9`](https://github.com/better-auth/better-auth/commit/b5742f9d08d7c6ae0848279b79c8bcc0a09082d7), [`a844c7d`](https://github.com/better-auth/better-auth/commit/a844c7dd087715678787cb10bf9670fad46e535b), [`e64ff72`](https://github.com/better-auth/better-auth/commit/e64ff720fb8514cb78aedd1660223d8b948284da)]:
  - @better-auth/core@1.6.6

## 1.6.5

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.1

## 1.7.0-beta.0

### Patch Changes

- Updated dependencies [[`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656)]:
  - @better-auth/core@1.7.0-beta.0
  - @better-auth/core@1.6.5

## 1.6.4

### Patch Changes

- [#9165](https://github.com/better-auth/better-auth/pull/9165) [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - chore(adapters): require patched `drizzle-orm` and `kysely` peer versions

  Narrows the `drizzle-orm` peer to `^0.45.2` and the `kysely` peer to `^0.28.14`. Both new ranges track the minor line that carries the vulnerability fix and nothing newer, so the adapters only advertise support for versions that have actually been tested against. Consumers on older ORM releases see an install-time warning and can upgrade alongside the adapter; the peer is marked optional, so installs do not hard-fail.

- Updated dependencies []:
  - @better-auth/core@1.6.4

## 1.6.3

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.3

## 1.6.2

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.2

## 1.6.1

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.1

## 1.6.0

### Minor Changes

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add case-insensitive query support for database adapters

### Patch Changes

- Updated dependencies [[`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33)]:
  - @better-auth/core@1.6.0

## 1.6.0-beta.0

### Minor Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add case-insensitive query support for database adapters

### Patch Changes

- Updated dependencies [[`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b)]:
  - @better-auth/core@1.6.0-beta.0
