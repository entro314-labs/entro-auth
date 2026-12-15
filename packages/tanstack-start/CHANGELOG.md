# @entro314labs/entro-auth-tanstack-start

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

- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.
- e5fcffa: New package for TanStack Start. `authHandlers` are the handlers of the auth route, also for a server that builds its auth instance per request. `sessionToken` and `tokenStore` keep one session token (the `jwt` plugin) between the browser and the server for calling another API: the browser asks `/token` once and keeps the answer in a cookie, and a page rendered on the server sends that token instead of signing a new one.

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

- 283b9ef: New package for TanStack Start. `authHandlers` are the handlers of the auth route, also for a server that builds its auth instance per request. `sessionToken` and `tokenStore` keep one session token (the `jwt` plugin) between the browser and the server for calling another API: the browser asks `/token` once and keeps the answer in a cookie, and a page rendered on the server sends that token instead of signing a new one.
