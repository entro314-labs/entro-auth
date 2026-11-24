# Changelog

Changes this fork makes on top of upstream Better Auth. Each package keeps its own `CHANGELOG.md` with upstream's history.

## Unreleased

Forked from Better Auth 1.7.27 (upstream commit `6aebc1d67`).

### Added

- `@entro-auth/capydb`: a database adapter for CapyDB built on `@capydb/drizzle`. With the `rls` option every auth query runs in a transaction that carries a row-level-security context; reads are retried after a scale-to-zero pause. `@entro-auth/capydb/kv` adds `capydbKvStorage`, a secondary storage on CapyDB K/V.

### Changed

- Renamed to Entro Auth. The main package is `entro-auth`, scoped packages are `@entro-auth/*`, and the CLI is `@entro-auth/cli`. `betterAuth()` is `entroAuth()`, `BetterAuth*` types are `EntroAuth*`, `BETTER_AUTH_*` environment variables are `ENTRO_AUTH_*`, and the default cookie prefix is `entro-auth`.

- The Drizzle adapter requires Drizzle ORM v1 (`drizzle-orm@1.0.0-rc.6` or later) and its Relations v2 API. `@entro-auth/drizzle-adapter` is now what upstream ships as `@better-auth/drizzle-adapter/relations-v2`; the Drizzle 0.x adapter and the `/relations-v2` entry point are gone. Generated schemas export `authRelations`, which has to be passed to `drizzle()`.
- `generate` and `init` write Drizzle schemas with the adapter's own generator, so both produce the v1 format.

### Fixed

- Drizzle adapter: a `where` on a field name that only exists on the table object's prototype (for example `constructor`) is rejected before the query runs. Upstream has this check only in its Drizzle 0.x adapter.
- Drizzle adapter: a joined `findMany` without a filter works on drizzle-orm 1.0.0-rc.6, which rejects the `where: undefined` the adapter used to pass.
- Drizzle schema generator: a field without `required` is `NOT NULL`, a unique field no longer also gets a separate unique index, and a foreign key to a table with `disableMigration` no longer emits a reference to a table that is not in the file. Upstream has these fixes only in its Drizzle 0.x generator.

### Removed

- Prisma and MongoDB: the `prisma-adapter` and `mongo-adapter` packages, the CLI's Prisma schema generator and the Prisma and MongoDB choices in `init`.

- Usage telemetry: the `@better-auth/telemetry` package, the `telemetry` option, the `BETTER_AUTH_TELEMETRY*` environment variables and the CLI's telemetry events.
- The `stripe`, `scim`, `electron` and `redis-storage` packages, with their docs pages.
- The `demo/` apps and the `e2e/` suites.
