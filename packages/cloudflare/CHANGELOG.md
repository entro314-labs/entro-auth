# @entro314labs/entro-auth-cloudflare

## 2.5.0

### Patch Changes

- fadae24: The published types of `@entro-auth/cloudflare` no longer carry a copy of the main package's types. One name in that copy pointed nowhere, so the context that `cloudflare()` receives in `init` was untyped for an application that checks library files.

## 2.4.0

No changes in this release.

## 2.3.0

### Minor Changes

- 2cc4e92: `perRequest` checks the schema once per isolate instead of on every request, so on Cloudflare Workers a request that needs no query opens no connection after the first. This holds for the Drizzle, CapyDB and Kysely adapters. A mismatch is checked again on the next request, so a migration is enough to recover.
  
  The pass counts for every connection `open` returns. If yours picks between databases, use one `perRequest` for each, or the others are not checked.

## 2.2.0

No changes in this release.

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

- e5fcffa: New package for Cloudflare Workers. `perRequest` gives every request its own database connection and auth instance, since a Worker cannot use one request's socket in another and a client created at module level fails once two requests overlap. The `cloudflare()` plugin reads the visitor's address from `CF-Connecting-IP`, so the rate limit counts per visitor instead of counting everybody together.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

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

### Minor Changes

- 283b9ef: New package for Cloudflare Workers. `perRequest` gives every request its own database connection and auth instance, since a Worker cannot use one request's socket in another and a client created at module level fails once two requests overlap. The `cloudflare()` plugin reads the visitor's address from `CF-Connecting-IP`, so the rate limit counts per visitor instead of counting everybody together.
