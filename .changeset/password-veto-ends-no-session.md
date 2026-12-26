---
"entro-auth": patch
---

When an `account.update.before` hook vetoes a new password by returning `false`, no session is ended. `/change-password` with `revokeOtherSessions`, and a password reset, ended every session although the password stayed as it was.

The answers are as before: both still say 200, and a reset still runs its `onPasswordReset` callbacks and marks the address as verified. `/change-password` returns `token: null` and the caller keeps their session, since no new one is made. To have such a request refused, throw an `APIError` in the hook.
