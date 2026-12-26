# @better-auth/kysely-adapter

## 2.5.0

No changes in this release.

## 2.4.0

### Patch Changes

- 222e1d9: `incrementOne` now counts from 0 when the counter holds no value. On SQL databases `NULL + 1` is `NULL`, so a nullable counter that was never written stayed empty however often it was incremented. For two-factor this meant the account lockout never triggered for a row created before `failedVerificationCount` existed: every wrong code left the count empty. A guard on the counter, such as `count > 0`, still does not match an empty one. The shared adapter suite checks this.
- 23a7e2c: On the Kysely adapter, the `contains`, `starts_with` and `ends_with` operators now find `%`, `_` and `\` in the value as characters. They were passed to `LIKE` as wildcards, so a search such as the admin plugin's user search for `_` matched every row, and a value from a request could widen a filter. The Drizzle adapter already escaped them. The shared adapter suite checks this.

## 2.3.0

### Patch Changes

- 2a65e81: On SQL Server, the Kysely adapter now deletes or clears the rows that reference a row before deleting it, following each table's declared `cascade` or `set null` rule, in one transaction. Deleting a user, an OAuth client, an agent host or a session now leaves the same rows behind as on PostgreSQL, also where the migration had to create the foreign key with `ON DELETE NO ACTION`. A `cascade` key from a table to itself is the exception: deleting a row that still has children fails on SQL Server, as the database keeps that key as `NO ACTION`.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

## 2.0.0

### Patch Changes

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

No changes in this release.

## 1.10.2

No changes in this release.

## 1.10.1

No changes in this release.

## 1.10.0

No changes in this release.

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

- 4d4196f: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- 0b21ba8: The `database` option is typed in an application that does not have Bun's types. Its type imported `Database` from `bun:sqlite` and `DatabaseSync` from `node:sqlite`; where either did not resolve, which is any application without `@types/bun`, the whole option became an error type: `database: 42` compiled, and a type-aware linter reported every use of the option as unsafe. The two are now described by the members Entro Auth reads (`BunSqliteDatabase`, `NodeSqliteDatabase`, exported beside `D1Database`), and a Bun or `node:sqlite` database is passed as before. An application that passed a value outside the documented ones may see a type error where it saw none; nothing changes at run time.
- 347e2d5: The SQLite, Bun SQLite, Node SQLite and D1 introspectors now follow Kysely 0.29's `DatabaseIntrospector`.
  
  - Every table they report carries `isForeign: false`.
  - They no longer implement `getMetadata()`, which Kysely 0.29 removed. On Kysely 0.28, call `getTables()` instead.

## 1.8.0-rc.14

No changes in this release.

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

## 1.8.0-rc.12

No changes in this release.

## 1.8.0-rc.11

No changes in this release.

## 1.8.0-rc.10

### Patch Changes

- 213a2be: The `database` option is typed in an application that does not have Bun's types. Its type imported `Database` from `bun:sqlite` and `DatabaseSync` from `node:sqlite`; where either did not resolve, which is any application without `@types/bun`, the whole option became an error type: `database: 42` compiled, and a type-aware linter reported every use of the option as unsafe. The two are now described by the members Entro Auth reads (`BunSqliteDatabase`, `NodeSqliteDatabase`, exported beside `D1Database`), and a Bun or `node:sqlite` database is passed as before. An application that passed a value outside the documented ones may see a type error where it saw none; nothing changes at run time.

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

### Minor Changes

- a27545c: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).

## 1.8.0-beta.13

### Patch Changes

- cfbea94: The SQLite, Bun SQLite, Node SQLite and D1 introspectors now follow Kysely 0.29's `DatabaseIntrospector`.
  
  - Every table they report carries `isForeign: false`.
  - They no longer implement `getMetadata()`, which Kysely 0.29 removed. On Kysely 0.28, call `getTables()` instead.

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

## 1.8.0-beta.0

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.0

## 1.7.27

## 1.7.26

## 1.7.25

## 1.7.24

## 1.7.23

### Patch Changes

- [#12530](https://github.com/better-auth/better-auth/pull/12530) [`9dc64fb`](https://github.com/better-auth/better-auth/commit/9dc64fbba9c39c10bc809e54a46a9ae21e4e15d4) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The Kysely adapter on PostgreSQL now saves `json` fields whose value is an array. Before, writing an array such as `[{ type: "payment" }]` to a plugin's `json` field failed with `invalid input syntax for type json`. JSON objects were not affected.

## 1.7.22

## 1.7.21

### Patch Changes

- [#11912](https://github.com/better-auth/better-auth/pull/11912) [`5c12074`](https://github.com/better-auth/better-auth/commit/5c120747e4d5ab37f1fa71fee11653ade82739bc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - If you use PostgreSQL and other schemas in the same database are dropped while Better Auth reads the database, for example one schema per tenant or parallel test runs, the startup schema check and `npx auth@latest migrate` no longer fail intermittently with `schema "…" does not exist` or `relation "…" does not exist`. The startup schema check now reads only the schemas on the connection's `search_path`, plus any schema set with `schemaName` or a schema plugin, and `migrate` reads only the schema it migrates. Before, both read every schema in the database. If no other schemas change while Better Auth reads the database, nothing changes for you.

## 1.7.20

## 1.7.19

## 1.7.18

## 1.7.17

### Patch Changes

- [#12220](https://github.com/better-auth/better-auth/pull/12220) [`fc2e00b`](https://github.com/better-auth/better-auth/commit/fc2e00bb4fd65e80246fdefcd5d8d5b1ea9d1512) Thanks [@bytaesu](https://github.com/bytaesu)! - On MySQL with `generateId: "serial"`, a `create` that fails because the table reports no auto-increment id no longer leaves the inserted row behind, so retrying does not fail with a duplicate key error.

## 1.7.16

### Patch Changes

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - On MySQL with `generateId: "serial"`, resolve the created row from the id reported by the INSERT itself instead of re-reading `LAST_INSERT_ID()` on a separate connection, and fail instead of guessing when no auto-increment id is reported.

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

- [#11490](https://github.com/better-auth/better-auth/pull/11490) [`9904b29`](https://github.com/better-auth/better-auth/commit/9904b29ece82ecf10f0bf5aa4b194d77aea2e898) Thanks [@aryan1306](https://github.com/aryan1306)! - Allow concurrent D1 queries on a shared auth instance with Kysely 0.29, avoiding cross-request I/O errors.

## 1.7.7

### Patch Changes

- [#11495](https://github.com/better-auth/better-auth/pull/11495) [`07bdf7e`](https://github.com/better-auth/better-auth/commit/07bdf7ecafb75222f7a24e0733cc3b056f84e9e8) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Kysely `consumeOne` now rejects a row if a concurrent write makes the original condition false. Previously, it could delete that row after waiting for the concurrent write. Consumption remains limited to one row.

## 1.7.6

### Patch Changes

- [#11366](https://github.com/better-auth/better-auth/pull/11366) [`d41e2ca`](https://github.com/better-auth/better-auth/commit/d41e2caf1a5bf09afc916087b739e0a5d00ab5c5) Thanks [@bytaesu](https://github.com/bytaesu)! - Use targeted PRAGMA queries when a Kysely dialect cannot introspect Cloudflare D1.

- [#11333](https://github.com/better-auth/better-auth/pull/11333) [`631ac29`](https://github.com/better-auth/better-auth/commit/631ac296a55ccecf51a7995e89a3e528a5f782da) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve logical model identity when a custom model name matches another schema key.

- [#11374](https://github.com/better-auth/better-auth/pull/11374) [`2b13e01`](https://github.com/better-auth/better-auth/commit/2b13e011b4a4f8be4e4c39573b9e962cbabb2094) Thanks [@bytaesu](https://github.com/bytaesu)! - Correctly detect database-generated SQLite primary keys during schema validation, including `INTEGER PRIMARY KEY` columns without `AUTOINCREMENT`.

## 1.7.5

### Patch Changes

- [#11203](https://github.com/better-auth/better-auth/pull/11203) [`cb627eb`](https://github.com/better-auth/better-auth/commit/cb627ebeb174d9a35ccc79018110bbc7a50a6fb8) Thanks [@dshukertjr](https://github.com/dshukertjr)! - Add a `database.schemaName` option for direct PostgreSQL connections. When set, the adapter and the CLI qualify every statement with that schema, so `auth generate` writes a schema-qualified migration that creates the schema before its tables instead of relying on the connection's `search_path`.

## 1.7.4

## 1.7.3

### Patch Changes

- [#11178](https://github.com/better-auth/better-auth/pull/11178) [`be0e007`](https://github.com/better-auth/better-auth/commit/be0e007e20ea310aa533acf49edfae34cfc797a9) Thanks [@bytaesu](https://github.com/bytaesu)! - Report missing tables, missing columns, and required columns Better Auth never writes during initialization, with guidance for fixing them. Kysely checks the live database schema. Authentication requests await the same check and are rejected if the schema does not match.

  Validation is enabled by default, including in production. Set `advanced.database.validateSchema: false` to disable runtime validation. `auth migrate` refuses to apply changes when required unwritten columns need manual repair.

## 1.7.2

### Patch Changes

- [#10875](https://github.com/better-auth/better-auth/pull/10875) [`d5d889b`](https://github.com/better-auth/better-auth/commit/d5d889bfd8708601d8f27526d35fb9568450b51e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix programmatic migrations failing on Cloudflare D1 while preserving existing-index validation across supported databases.

## 1.7.1

## 1.7.0

### Minor Changes

- [#10622](https://github.com/better-auth/better-auth/pull/10622) [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Raw database instances (better-sqlite3, `node:sqlite`, `bun:sqlite`, `mysql2`, `pg`) passed directly as `database` now get native adapter transactions automatically, matching the behavior of the explicit `{ db }`/`{ dialect }` config shapes. This unblocks plugins that require native transactions (such as `@better-auth/scim`) when the database is provided in the quickstart `database: new Database(...)` shape.

  Cloudflare D1 still reports no native transaction support, since D1 has no interactive transactions.

### Patch Changes

- [#10377](https://github.com/better-auth/better-auth/pull/10377) [`e4818b5`](https://github.com/better-auth/better-auth/commit/e4818b545984dce99e3c798ead5691c5bf775a70) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Fix SQLite dialect bundles with Kysely 0.29 by using locally mirrored migration-table constants.

## 1.7.0-rc.6

## 1.7.0-rc.5

## 1.7.0-rc.4

## 1.7.0-rc.3

### Minor Changes

- [#10622](https://github.com/better-auth/better-auth/pull/10622) [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Raw database instances (better-sqlite3, `node:sqlite`, `bun:sqlite`, `mysql2`, `pg`) passed directly as `database` now get native adapter transactions automatically, matching the behavior of the explicit `{ db }`/`{ dialect }` config shapes. This unblocks plugins that require native transactions (such as `@better-auth/scim`) when the database is provided in the quickstart `database: new Database(...)` shape.

  Cloudflare D1 still reports no native transaction support, since D1 has no interactive transactions.

## 1.7.0-rc.2

### Patch Changes

- [#10377](https://github.com/better-auth/better-auth/pull/10377) [`e4818b5`](https://github.com/better-auth/better-auth/commit/e4818b545984dce99e3c798ead5691c5bf775a70) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Fix SQLite dialect bundles with Kysely 0.29 by using locally mirrored migration-table constants.

## 1.7.0-rc.1

## 1.7.0-rc.0

## 1.7.0-beta.10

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

- Updated dependencies []:
  - @better-auth/core@1.6.23

## 1.6.22

### Patch Changes

- Updated dependencies [[`8bd43d9`](https://github.com/better-auth/better-auth/commit/8bd43d9d8312fd9ddbfb8fb5c827cf0a0e55132d)]:
  - @better-auth/core@1.6.22

## 1.6.21

### Patch Changes

- [#10180](https://github.com/better-auth/better-auth/pull/10180) [`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - `adapter.update` now returns `null` when no row matches or when it is called without a predicate. Use `updateMany` for intentional bulk updates.

  The Kysely MySQL adapter no longer returns a row after a guarded update misses. Updates with an `id` guard also return the targeted row when `id` is not the first predicate. Keep MySQL rows-matched semantics enabled, which mysql2 does by default through `FOUND_ROWS`; disabling it can make idempotent updates look like misses.

  The Prisma adapter now returns `null` when an update guard excludes the targeted row instead of surfacing Prisma's not-found exception. The shared adapter test suite now asserts the same fail-closed update behavior for adapter implementations.

- Updated dependencies [[`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a), [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86), [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de), [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055)]:
  - @better-auth/core@1.6.21

## 1.6.20

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.6.20

## 1.6.19

### Patch Changes

- Updated dependencies [[`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63), [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246)]:
  - @better-auth/core@1.6.19

## 1.6.18

### Patch Changes

- Updated dependencies [[`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c)]:
  - @better-auth/core@1.6.18

## 1.6.17

### Patch Changes

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Counter updates on the memory, Kysely, Drizzle, Prisma, and MongoDB adapters (used for rate limiting and API-key usage limits) are now atomic on the default configuration, where adapter transactions are not enabled. Each adapter implements `incrementOne` natively as a single statement.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - SQLite mutations through the Bun and Node drivers now report the number of affected rows and the inserted row id, so writes are no longer seen as affecting zero rows. The Bun driver also binds multiple query parameters correctly. `consumeOne` now works on SQL Server, which has no `LIMIT` clause.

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

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Remove deprecated `numUpdatedOrDeletedRows` from D1 dialect

- Updated dependencies [[`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33)]:
  - @better-auth/core@1.6.0

## 1.6.0-beta.0

### Minor Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add case-insensitive query support for database adapters

### Patch Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Remove deprecated `numUpdatedOrDeletedRows` from D1 dialect

- Updated dependencies [[`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b)]:
  - @better-auth/core@1.6.0-beta.0
