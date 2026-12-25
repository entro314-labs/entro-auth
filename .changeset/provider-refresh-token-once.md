---
"entro-auth": patch
---

Concurrent `getAccessToken` and `refreshToken` calls for an account whose access token has run out no longer fail with `FAILED_TO_GET_ACCESS_TOKEN` or `FAILED_TO_REFRESH_ACCESS_TOKEN` on a provider that rotates refresh tokens. Each call used the stored refresh token on its own: the provider accepted the first and refused the rest, and some providers revoke every token of the grant when a refresh token is used twice.

One call now refreshes with the provider and the others take its result, across server instances that share a database too. This needs verification values in the database. A setup that keeps them in secondary storage only behaves as before, and the in-memory adapter coordinates calls within one process.
