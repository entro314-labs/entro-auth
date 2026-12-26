# @entro314labs/entro-auth-tanstack-start

## 2.5.0

No changes in this release.

## 2.4.0

No changes in this release.

## 2.3.0

### Patch Changes

- bfeb1ea: `authHandlers` now forwards `PUT`, `PATCH` and `DELETE` to the auth server as well as `GET` and `POST`. Behind a route built from it, a directory's SCIM changes, deactivations and removals never reached the auth server: TanStack Start answered them itself, with the app's page or a 404, so people a directory removed kept their access and the directory was not told why.

## 2.2.0

No changes in this release.

## 2.1.0

No changes in this release.

## 2.0.0

### Patch Changes

- Updated dependencies [bdeaed4]
- Updated dependencies [1e17dce]
- Updated dependencies [4cbb4f9]
- Updated dependencies [582ed60]
- Updated dependencies [453495d]
- Updated dependencies [4eff481]
- Updated dependencies [060ad56]
- Updated dependencies [229b868]
- Updated dependencies [a45b968]
- Updated dependencies [2d6fa00]
- Updated dependencies [71576d0]
- Updated dependencies [9ab5fe6]
- Updated dependencies [45758f2]
- Updated dependencies [e97398a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [a118d10]
- Updated dependencies [e831c36]
- Updated dependencies [ce78fc7]
- Updated dependencies [59445af]
- Updated dependencies [2086ab7]
- Updated dependencies [2d95d50]
- Updated dependencies [a7cf91d]
- Updated dependencies [026934a]
- Updated dependencies [1121070]
- Updated dependencies [b4b6b8c]
- Updated dependencies [1b45c56]
- Updated dependencies [806354c]
- Updated dependencies [cf67965]
- Updated dependencies [dd576a9]
- Updated dependencies [b758948]
- Updated dependencies [6653cc7]
- Updated dependencies [6653cc7]
- Updated dependencies [f1dc9c2]
- Updated dependencies [a7b78a1]
- Updated dependencies [8f9f705]
- Updated dependencies [ac4ba35]
- Updated dependencies [45b49f8]
- Updated dependencies [9cb20c1]
- Updated dependencies [040f00a]
- Updated dependencies [2f6503b]
- Updated dependencies [ef255c6]
- Updated dependencies [3a38c32]
- Updated dependencies [ceae3de]
  - entro-auth@2.0.0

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
