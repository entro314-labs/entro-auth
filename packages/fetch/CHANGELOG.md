# @entro314labs/entro-auth-fetch

## 2.5.0

No changes in this release.

## 2.4.0

No changes in this release.

## 2.3.0

### Minor Changes

- 2cfc9f1: Requests no schema describes are typed `unknown` in the places that still had `any`. This changes types only: check a value with a schema or with `isRecord` from `@entro-auth/core/utils/is-record` before you read a field.
  
  - `GenericEndpointContext` and `HookEndpointContext` (a hook's `matcher`, an `originCheck`, a database hook): `ctx.body` is `unknown` and `ctx.query` is `Record<string, unknown> | undefined`.
  - `@entro-auth/fetch`: `request.body` in every hook and the extra fields of `ErrorContext.error` are `unknown`, `request.query` and `request.params` are `object`, and `jsonParser` returns `unknown`.
  - `@entro-auth/call`: an endpoint's own `metadata` keys, the result of a `StrictEndpoint` without a type argument, and what the router's `onRequest` and `onResponse` return are `unknown`.
  - `@entro-auth/oauth-provider`: `OAuthAuthorizationQuery` is a type alias instead of an interface, so it can no longer be extended by declaration merging.

## 2.2.0

No changes in this release.

## 2.1.0

No changes in this release.

## 2.0.0

### Major Changes

- 2f6503b: Request bodies, queries and response data that no schema describes are now typed `unknown` instead of `any`, so TypeScript makes you check them before you read a field.
  
  What changed:
  
  * `ctx.body` of an endpoint or middleware without a `body` schema is `unknown`, and `ctx.query` without a `query` schema is `Record<string, unknown> | undefined`. This covers the `ctx` of every `createAuthMiddleware` handler, so `hooks.before` and `hooks.after` in your config and in plugins. `ctx.returned` is `unknown`, and `MiddlewareResponse` allows `Record<string, unknown>`.
  * In `@entro-auth/fetch`, `EntroFetchOption` defaults `Body` and `Res` to `unknown` and `Query` and `Params` to `object`. `SuccessContext` and `FetchHooks` default to `unknown`, so `context.data` in an `onSuccess` hook is `unknown` unless the call declares its response type (`$fetch<User>(...)`). The `fetchOptions` of `createAuthClient` and its methods are typed as before. `EntroFetchError.error` is `unknown`. A `createSchema` route without an `input` schema takes a body of type `unknown`.
  * `parseStandardSchema` accepts an input of any type.
  * `@entro-auth/core/utils/is-record` exports `isRecord(value)`, which narrows an `unknown` to `Record<string, unknown>` (not `null`, not an array).
  
  What to change: narrow the value before you read it, with a schema, `isRecord` or a `typeof` check. Endpoints with a `body` or `query` schema, and calls with a declared response type, are typed as before.
  
  ```ts
  // Before
  before: createAuthMiddleware(async (ctx) => {
  	if (!ctx.body?.email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  
  // After
  before: createAuthMiddleware(async (ctx) => {
  	const email = isRecord(ctx.body) ? ctx.body.email : undefined;
  	if (typeof email !== "string" || !email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  ```
  
  `requireResourceOwnership` and `requireOrgRole` now treat a resource or organization id that is neither a string nor a number as missing, and answer `400 BAD_REQUEST`.
  
  A middleware or endpoint context passed whole to another endpoint without a `body` schema no longer type-checks, because that endpoint takes no body: pass `{ ...ctx, body: undefined }`. See the 2.0 upgrade guide for the fetch hooks and `EntroFetchError`.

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

- 36fa10e: The fetch client's exports carry Entro names: `betterFetch` is `entroFetch`, `BetterFetchError` is `EntroFetchError`, and the `BetterFetch*` types (`BetterFetchOption`, `BetterFetchPlugin`, `BetterFetchResponse`, `BetterFetch`) are `EntroFetch*`. Update imports from `@entro314labs/entro-auth-fetch`; the old names are gone.
- 5ee1a1b: The router, the fetch client and the crypto utilities are part of this repository now: `@entro314labs/entro-auth-call` and `@entro314labs/entro-auth-fetch` are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `createHash`, …).
  
  An application that imported `better-call`, `@better-fetch/fetch` or `@better-auth/utils` directly has to import the new packages instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

### Patch Changes

- 36fa10e: An "Invalid URL" error now carries the original `TypeError` as its `cause`.

## 1.8.0-rc.14

### Minor Changes

- 887fef2: The fetch client's exports carry Entro names: `betterFetch` is `entroFetch`, `BetterFetchError` is `EntroFetchError`, and the `BetterFetch*` types (`BetterFetchOption`, `BetterFetchPlugin`, `BetterFetchResponse`, `BetterFetch`) are `EntroFetch*`. Update imports from `@entro314labs/entro-auth-fetch`; the old names are gone.

### Patch Changes

- 887fef2: An "Invalid URL" error now carries the original `TypeError` as its `cause`.

## 1.8.0-rc.13

### Minor Changes

- e57df15: Entro Auth no longer depends on `better-call`, `@better-fetch/fetch` or `@better-auth/utils`. They are part of this repository now: `@entro314labs/entro-auth-call` (from better-call 1.4.6) and `@entro314labs/entro-auth-fetch` (from @better-fetch/fetch 1.3.3) are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `betterFetch`, `createHash`, …).
  
  An application that imports one of the three packages by name has to import the new one instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.
