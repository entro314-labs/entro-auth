# @entro314labs/entro-auth-call

## 2.5.0

### Patch Changes

- a2e8bfc: A bearer token that the session cookie could not hold, with a part too many or a signature without its padding, no longer hides the session cookie sent beside it. Such a request was refused, and a sign-out answered success without ending any session.
- @entro-auth/fetch@2.5.0

## 2.4.0

### Patch Changes

- @entro-auth/fetch@2.4.0

## 2.3.0

### Minor Changes

- 2cfc9f1: Requests no schema describes are typed `unknown` in the places that still had `any`. This changes types only: check a value with a schema or with `isRecord` from `@entro-auth/core/utils/is-record` before you read a field.
  
  - `GenericEndpointContext` and `HookEndpointContext` (a hook's `matcher`, an `originCheck`, a database hook): `ctx.body` is `unknown` and `ctx.query` is `Record<string, unknown> | undefined`.
  - `@entro-auth/fetch`: `request.body` in every hook and the extra fields of `ErrorContext.error` are `unknown`, `request.query` and `request.params` are `object`, and `jsonParser` returns `unknown`.
  - `@entro-auth/call`: an endpoint's own `metadata` keys, the result of a `StrictEndpoint` without a type argument, and what the router's `onRequest` and `onResponse` return are `unknown`.
  - `@entro-auth/oauth-provider`: `OAuthAuthorizationQuery` is a type alias instead of an interface, so it can no longer be extended by declaration merging.

### Patch Changes

- Updated dependencies [2cfc9f1]
  - @entro-auth/fetch@2.3.0

## 2.2.0

### Patch Changes

- @entro-auth/fetch@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/fetch@2.1.0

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

### Patch Changes

- 7fa80a2: Cookie headers are parsed more strictly. A value that starts with a double quote but does not end with one keeps all its characters (`a="abc` used to read as `ab`), pairs whose name is not a token or whose value contains a control character are skipped, and only spaces and tabs are trimmed. A repeated name still keeps its first valid value.
- 1255749: A throw in a router's `onRequest` or `onResponse` hook now goes through `onError` and the default error handling instead of rejecting the handler, and an error from `onRequest` passes through `onResponse`. `toNodeHandler` answers 400 when a request cannot be built (a malformed `Host` header, the `TRACE` method), passes later failures to Express's `next` when there is one and otherwise answers 500, so a plain `node:http` or Express 4 server no longer crashes. `X-Forwarded-Proto` uses its first value, so a request through several proxies gets a valid URL.
- ef59598: Signing and verifying cookies no longer imports the HMAC key on every call. Keys imported from string secrets are cached (up to 64, least recently used first out), and concurrent calls for the same secret share one import. This saves one to three key imports on each session read.
- Updated dependencies [2f6503b]
  - @entro-auth/fetch@2.0.0

## 1.10.5

### Patch Changes

- @entro-auth/fetch@1.10.5

## 1.10.4

### Patch Changes

- @entro-auth/fetch@1.10.4

## 1.10.3

### Patch Changes

- @entro-auth/fetch@1.10.3

## 1.10.2

### Patch Changes

- @entro-auth/fetch@1.10.2

## 1.10.1

### Patch Changes

- @entro-auth/fetch@1.10.1

## 1.10.0

### Patch Changes

- @entro-auth/fetch@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- Updated dependencies [53d8120]
  - @entro-auth/fetch@1.9.0

## 1.8.0

### Minor Changes

- 36fa10e: `BetterCallError` is `EntroCallError`, the symbol that carries an `APIError`'s response headers is `Symbol.for("entro-call:api-error-headers")` (read it through the exported `kAPIErrorHeaderSymbol`), and the generated OpenAPI document's default description is "Entro Auth Open API".
- 0e3b9c6: Route paths follow rou3 1.0's patterns. A path with more than one `*`, `**`, `:name+` or `:name*` now throws when the router is created; use a regex group such as `/file-([^-]+)-([^-]+).png` to capture several parts. A bare `**` match puts its value under `params["0"]` (typed `string | undefined`); `params._` still carries it at runtime, but is now typed as an optional, deprecated `string | undefined`, so code that reads it as `string` no longer compiles.
- 5ee1a1b: The router, the fetch client and the crypto utilities are part of this repository now: `@entro314labs/entro-auth-call` and `@entro314labs/entro-auth-fetch` are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `createHash`, …).
  
  An application that imported `better-call`, `@better-fetch/fetch` or `@better-auth/utils` directly has to import the new packages instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

### Patch Changes

- 0e3b9c6: The Node.js adapter passes each `Set-Cookie` header to the response as the `Response` holds it, instead of re-splitting a comma-joined header, and no longer depends on `set-cookie-parser`.
- 6ea3872: The OpenAPI document that the call package's router generates is titled "Entro Auth". It carried the name of the project the package was vendored from.
- Updated dependencies [36fa10e]
- Updated dependencies [36fa10e]
- Updated dependencies [5ee1a1b]
  - @entro314labs/entro-auth-fetch@1.8.0

## 1.8.0-rc.14

### Minor Changes

- 887fef2: `BetterCallError` is `EntroCallError`, the symbol that carries an `APIError`'s response headers is `Symbol.for("entro-call:api-error-headers")` (read it through the exported `kAPIErrorHeaderSymbol`), and the generated OpenAPI document's default description is "Entro Auth Open API".
- 67f3ab7: Route paths follow rou3 1.0's patterns. A path with more than one `*`, `**`, `:name+` or `:name*` now throws when the router is created; use a regex group such as `/file-([^-]+)-([^-]+).png` to capture several parts. A bare `**` match puts its value under `params["0"]` (typed `string | undefined`); `params._` still carries it at runtime, but is now typed as an optional, deprecated `string | undefined`, so code that reads it as `string` no longer compiles.

### Patch Changes

- 67f3ab7: The Node.js adapter passes each `Set-Cookie` header to the response as the `Response` holds it, instead of re-splitting a comma-joined header, and no longer depends on `set-cookie-parser`.
- Updated dependencies [887fef2]
- Updated dependencies [887fef2]
  - @entro314labs/entro-auth-fetch@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- e57df15: Entro Auth no longer depends on `better-call`, `@better-fetch/fetch` or `@better-auth/utils`. They are part of this repository now: `@entro314labs/entro-auth-call` (from better-call 1.4.6) and `@entro314labs/entro-auth-fetch` (from @better-fetch/fetch 1.3.3) are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `betterFetch`, `createHash`, …).
  
  An application that imports one of the three packages by name has to import the new one instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

### Patch Changes

- 96a1a23: The OpenAPI document that the call package's router generates is titled "Entro Auth". It carried the name of the project the package was vendored from.
- Updated dependencies [e57df15]
  - @entro314labs/entro-auth-fetch@1.8.0-rc.13
