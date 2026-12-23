---
"@entro-auth/core": minor
"entro-auth": minor
"@entro-auth/call": minor
"@entro-auth/fetch": minor
"@entro-auth/oauth-provider": minor
---

Requests no schema describes are typed `unknown` in the places that still had `any`. This changes types only: check a value with a schema or with `isRecord` from `@entro-auth/core/utils/is-record` before you read a field.

- `GenericEndpointContext` and `HookEndpointContext` (a hook's `matcher`, an `originCheck`, a database hook): `ctx.body` is `unknown` and `ctx.query` is `Record<string, unknown> | undefined`.
- `@entro-auth/fetch`: `request.body` in every hook and the extra fields of `ErrorContext.error` are `unknown`, `request.query` and `request.params` are `object`, and `jsonParser` returns `unknown`.
- `@entro-auth/call`: an endpoint's own `metadata` keys, the result of a `StrictEndpoint` without a type argument, and what the router's `onRequest` and `onResponse` return are `unknown`.
- `@entro-auth/oauth-provider`: `OAuthAuthorizationQuery` is a type alias instead of an interface, so it can no longer be extended by declaration merging.
