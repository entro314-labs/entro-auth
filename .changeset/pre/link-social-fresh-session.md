---
"@entro314labs/entro-auth": minor
---

`/link-social` now needs a fresh session. Linking a provider adds a way of signing in to the account, and until now any live session could start it, however long ago it signed in, while unlinking already wanted a fresh one. A session older than `session.freshAge` (one day by default) is refused with `SESSION_NOT_FRESH` (403); sign the user in again and retry. This includes a re-link that only asks an already linked provider for more scopes. `assertFreshSession` is exported from `@entro314labs/entro-auth/api` for endpoints that want the same check only some of the time.
