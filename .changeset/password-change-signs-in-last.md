---
"entro-auth": minor
---

BREAKING: `/change-password` with `revokeOtherSessions` makes the caller's new session last, in a transaction of its own, after the new password is saved and the other sessions are revoked. When that session cannot be made or handed over, because a `session.create.before` hook refuses it or the store is down, the password stays changed and the caller is signed out. Until now the password was put back, on adapters with transactions.

Whatever fails once the password is saved, or may be, with `revokeOtherSessions` or without, the request answers 500 with the new code `PASSWORD_CHANGED_BUT_NOT_FINISHED`. It may be when the connection breaks during the write, on an adapter without transactions, and the account cannot be read afterwards either: the sessions are ended then as well. It was `FAILED_TO_GET_SESSION`, an empty 500 or the error of the hook that failed, which could read as a change that was refused. The cause is logged. If the password is known to be saved and only the revocation or a hook failed, the caller's new session comes with the answer, where there was none.

If another request replaces the password before the caller's new session has been checked once more, that session is deleted: the answer is the same 500, and the caller is signed out.

On an adapter without transactions, the password also stays changed when the sessions cannot be revoked. It used to stay as it was.

**What to do:** if you refuse sessions in `session.create.before` to keep somebody from changing their password, refuse the request in a `hooks.before` for `/change-password` instead. The same goes for an error thrown in `account.update.after` that your client reads. In the client, treat `PASSWORD_CHANGED_BUT_NOT_FINISHED` as a changed password: ask the person to sign in with the new one if they are signed out, and with the old one should that be refused.
