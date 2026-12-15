# @entro314labs/entro-auth-call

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
