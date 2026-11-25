---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
---

`internalAdapter.renewSession(token)` gives a live session a new token and makes it fresh, keeping its id and expiry. A plugin that has just had the person prove who they are can use it in place of creating a session and deleting the old one, which ends everything issued in the old session. It resolves null, and changes nothing, for a session that is unknown, expired or revoked, when another call renewed it first, or when a `session.update.before` hook refuses.
