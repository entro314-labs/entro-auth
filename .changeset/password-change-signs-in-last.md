---
"entro-auth": minor
---

BREAKING: `/change-password` with `revokeOtherSessions` makes the caller's new session last, after the new password is saved and the other sessions are revoked. When that session cannot be made, because a `session.create.before` hook refuses it or the store is down, the password stays changed and the caller is signed out. Until now the password was put back, on adapters with transactions. The request answers 500 with the new code `PASSWORD_CHANGED_BUT_NOT_FINISHED`, where it was `FAILED_TO_GET_SESSION` or the hook's own error.

The same code is the answer when the password was saved and the other sessions could not all be revoked. The caller's new session comes with it. On an adapter without transactions, that now includes a revocation that fails at once: it used to leave the old password in place.

**What to do:** if you refuse sessions in `session.create.before` to keep somebody from changing their password, refuse the request in a `hooks.before` for `/change-password` instead. If your client handles errors of `changePassword`, treat `PASSWORD_CHANGED_BUT_NOT_FINISHED` as a changed password: ask the person to sign in with the new one if they are signed out.
