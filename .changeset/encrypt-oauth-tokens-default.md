---
"@entro314labs/entro-auth": minor
---

OAuth access, refresh and ID tokens are encrypted at rest by default: `account.encryptOAuthTokens` now defaults to `true`.

Tokens stored in plain text before the upgrade are still read. Set `encryptOAuthTokens: false` if you encrypt tokens yourself in `databaseHooks`.
