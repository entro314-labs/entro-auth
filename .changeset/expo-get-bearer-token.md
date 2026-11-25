---
"@entro314labs/entro-auth-expo": minor
---

The Expo client has `getBearerToken()`: the stored session as the signed token the server's `bearer` plugin takes in an `Authorization` header (also with `requireSignature`), or `null` when signed out. An app whose own API takes `Authorization` no longer has to parse the string `getCookie()` returns, know both cookie names and decode the value.
