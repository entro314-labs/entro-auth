# @entro314labs/entro-auth-fetch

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
