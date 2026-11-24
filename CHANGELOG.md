# Changelog

Changes this fork makes on top of upstream Better Auth. Each package keeps its own `CHANGELOG.md` with upstream's history.

## Unreleased

Forked from Better Auth 1.7.27 (upstream commit `6aebc1d67`).

### Changed

- Renamed to Entro Auth. The main package is `entro-auth`, scoped packages are `@entro-auth/*`, and the CLI is `@entro-auth/cli`. `betterAuth()` is `entroAuth()`, `BetterAuth*` types are `EntroAuth*`, `BETTER_AUTH_*` environment variables are `ENTRO_AUTH_*`, and the default cookie prefix is `entro-auth`.

### Removed

- Usage telemetry: the `@better-auth/telemetry` package, the `telemetry` option, the `BETTER_AUTH_TELEMETRY*` environment variables and the CLI's telemetry events.
- The `stripe`, `scim`, `electron` and `redis-storage` packages, with their docs pages.
- The `demo/` apps and the `e2e/` suites.
