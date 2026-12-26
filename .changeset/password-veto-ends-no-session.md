---
"entro-auth": minor
---

BREAKING: When an `account.update.before` hook vetoes a new password by returning `false`, or an `account.create.before` hook does so in a reset for a user who had none, no session is ended and none is made. `/change-password` with `revokeOtherSessions`, and a password reset, ended every session although the password stayed as it was, and `/change-password` gave its caller a new one.

`/change-password` still answers 200, now with `token: null` and no cookie: the caller keeps the session they have. A reset still answers 200 as well, runs its `onPasswordReset` callbacks and marks the address as verified, as before.

**What to do:** do not take `token` for given in the answer of `changePassword` if you have such a hook. To have the request refused, throw an `APIError` in the hook.
