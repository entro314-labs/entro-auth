# @entro314labs/entro-auth-capydb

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
