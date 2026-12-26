# @entro314labs/entro-auth-capydb

## 2.5.0

### Patch Changes

- Updated dependencies [642de57]
  - @entro-auth/drizzle-adapter@2.5.0

## 2.4.0

### Patch Changes

- Updated dependencies [4bf4d98]
  - @entro-auth/drizzle-adapter@2.4.0

## 2.3.0

### Minor Changes

- a4bf143: The schema check on the Drizzle and CapyDB adapters now reads the database too, so a migration that was not applied is named before the first request instead of failing in the middle of a sign-in. It used to look at your Drizzle schema object only.
  
  **Before you upgrade:** if a table Entro Auth uses lacks a column your Drizzle schema has, or has a required column without a default that the schema does not have, every request now fails until the database is changed. Run `npx @entro-auth/cli@latest check schema` against the database first. That command now needs a connection for Drizzle.
  
  The check is one catalog query on the first use of each instance.

### Patch Changes

- Updated dependencies [a4bf143]
- Updated dependencies [36e1659]
- Updated dependencies [fc68beb]
- Updated dependencies [cdcb71d]
- Updated dependencies [476bc14]
  - @entro-auth/drizzle-adapter@2.3.0

## 2.2.0

### Patch Changes

- Updated dependencies [00a7326]
  - @entro-auth/drizzle-adapter@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/drizzle-adapter@2.1.0

## 2.0.0

### Patch Changes

- Updated dependencies [b758948]
- Updated dependencies [2ebbd8c]
- Updated dependencies [fdc7a80]
- Updated dependencies [1762cc3]
- Updated dependencies [2976640]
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
  - @entro-auth/drizzle-adapter@2.0.0

## 1.10.5

### Patch Changes

- @entro-auth/drizzle-adapter@1.10.5

## 1.10.4

### Patch Changes

- @entro-auth/drizzle-adapter@1.10.4

## 1.10.3

### Patch Changes

- Updated dependencies [99e248e]
  - @entro-auth/drizzle-adapter@1.10.3

## 1.10.2

### Patch Changes

- @entro-auth/drizzle-adapter@1.10.2

## 1.10.1

### Patch Changes

- Updated dependencies [c76f0cd]
- Updated dependencies [c76f0cd]
- Updated dependencies [da53a7e]
  - @entro-auth/drizzle-adapter@1.10.1

## 1.10.0

### Patch Changes

- Updated dependencies [5577632]
- Updated dependencies [375a739]
- Updated dependencies [0fd5388]
  - @entro-auth/drizzle-adapter@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- 691ec24: The CapyDB adapter now asks for `@capydb/drizzle` 1.11.2 or later and `@capydb/kv` 2.1.0 or later, still below their next major versions. Projects on older CapyDB releases need to upgrade them.
- Updated dependencies [53d8120]
  - @entro-auth/drizzle-adapter@1.9.0

## 1.8.0

### Minor Changes

- 89c7dbb: Add `@entro314labs/entro-auth-capydb`: a database adapter for CapyDB built on `@capydb/drizzle`, which can run every auth query under a row-level-security context and retries reads after a scale-to-zero pause, and `capydbKvStorage`, a secondary storage on CapyDB K/V.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- e067acc: Let the CapyDB database adapter and the K/V storage be installed one without the other. `@capydb/drizzle`, `drizzle-orm` and `postgres` are now optional peer dependencies, as `@capydb/kv` and `@upstash/redis` already were, so a project that only uses `@entro314labs/entro-auth-capydb/kv` beside another database is not asked for the database packages.
- Updated dependencies [2c4874c]
- Updated dependencies [c7a7926]
- Updated dependencies [9442e53]
- Updated dependencies [5ee1a1b]
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0

## 1.8.0-rc.14

### Patch Changes

- Updated dependencies [5812277]
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- Updated dependencies [4eb4700]
- Updated dependencies [e57df15]
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.13

## 1.8.0-rc.12

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.12

## 1.8.0-rc.11

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.11

## 1.8.0-rc.10

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.10

## 1.8.0-rc.9

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.9

## 1.8.0-rc.8

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.8

## 1.8.0-rc.7

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.7

## 1.8.0-rc.6

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.6

## 1.8.0-rc.5

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.5

## 1.8.0-rc.4

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.4

## 1.8.0-rc.3

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3

## 1.8.0-rc.2

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.2

## 1.8.0-rc.1

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.1

## 1.8.0-beta.15

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.15

## 1.8.0-beta.14

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.14

## 1.8.0-beta.13

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.13

## 1.8.0-beta.12

### Minor Changes

- c55a511: Add `@entro314labs/entro-auth-capydb`: a database adapter for CapyDB built on `@capydb/drizzle`, which can run every auth query under a row-level-security context and retries reads after a scale-to-zero pause, and `capydbKvStorage`, a secondary storage on CapyDB K/V.

### Patch Changes

- c238db5: Let the CapyDB database adapter and the K/V storage be installed one without the other. `@capydb/drizzle`, `drizzle-orm` and `postgres` are now optional peer dependencies, as `@capydb/kv` and `@upstash/redis` already were, so a project that only uses `@entro314labs/entro-auth-capydb/kv` beside another database is not asked for the database packages.
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.12
