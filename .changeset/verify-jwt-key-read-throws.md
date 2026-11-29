---
"@entro314labs/entro-auth": patch
---

`auth.api.verifyJWT` throws when the signing keys cannot be read, where it answered `{ payload: null }`. A database that was away gave the same answer as a forged token, so a service that trusted it signed everybody out on a database fault. `null` now means only that the token was checked and refused; catch the error and answer it as a failure of your own.
