# @entro314labs/entro-auth-opsisid

## 1.8.0

### Minor Changes

- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.
- 09439cc: New package for OpsisID, the EU identity verification service. `opsisidSignIn` is a Generic OAuth provider that signs people in with their country's eID through OpsisID's OpenID Connect provider; the app gets a subject that stays the same for the person and no personal data unless OpsisID granted a disclosure. The `opsisid()` plugin verifies a signed-in user (`/opsisid/verify`), naming the user in a pushed authorization request so they cannot verify as someone else, keeps each result in an `opsisidVerification` table, and records a reviewer's later decision from OpsisID's signed webhook (`/opsisid/webhook`).

### Patch Changes

- aa3a30d: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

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

- cb6e12c: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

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

### Minor Changes

- cd70aed: New package for OpsisID, the EU identity verification service. `opsisidSignIn` is a Generic OAuth provider that signs people in with their country's eID through OpsisID's OpenID Connect provider; the app gets a subject that stays the same for the person and no personal data unless OpsisID granted a disclosure. The `opsisid()` plugin verifies a signed-in user (`/opsisid/verify`), naming the user in a pushed authorization request so they cannot verify as someone else, keeps each result in an `opsisidVerification` table, and records a reviewer's later decision from OpsisID's signed webhook (`/opsisid/webhook`).
