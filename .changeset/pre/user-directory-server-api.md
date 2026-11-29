---
"@entro314labs/entro-auth": minor
---

Server code can read the user directory and provision an account through `auth.api`: `findUserById`, `findUserByEmail`, `findUsers`, `countUsers` and `findOrCreateUser`. They have no HTTP route. An application that only needed "list my users" or "the account under this address, made if missing" had to take the admin plugin or reach into `$context.internalAdapter`. `findOrCreateUser` survives two calls at once for the same new address, never marks the address verified, and passes on a refusal from `validateUserInfo`, a `user.create.before` hook or the waitlist.
