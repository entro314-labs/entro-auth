---
"entro-auth": patch
"@entro-auth/sso": patch
---

The account cookie (`account.storeAccountCookie`), which holds a provider's tokens, no longer outlives its session: each time it is written, it ends with the session at the latest, also with one that a `session.create.before` hook made shorter.
