---
"entro-auth": patch
---

The account cookie (`account.storeAccountCookie`), which holds a provider's tokens, no longer outlives its session: each time it is written, it ends with the session at the latest. After a secret rotation, one made with an earlier secret for another user is ignored and cleared.
