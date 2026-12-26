---
"entro-auth": minor
---

BREAKING: A password change that revokes the other sessions, and a password reset, save the new password first and revoke the sessions after it. A request that is refused therefore ends no session, also on an adapter without transactions, and neither does one whose write fails, unless the server cannot tell whether the password was written. Your database hooks run in another order:

- `account.update.before` runs before `session.delete.before`, and also for a request that is then refused because the password was changed meanwhile. It runs twice for a change whose current password had its hash upgraded in the meantime.
- `account.update.after` runs before `session.delete.after`. When it fails, `session.delete.after` is skipped for the sessions that were ended, and no longer the other way round. Set `independentAfter` on a hook that has to run in any case.
- In `/change-password`, both of these `after` hooks run before `session.create.before` and `session.create.after`. When one of them fails, `session.create.after` runs all the same. It was skipped.

On an adapter without transactions, a reset whose sessions cannot be revoked is saved all the same. It used to leave the old password in place.

When a user has several credential accounts, a password change gives the new password to all of them, as a reset did. Your `account.update` hooks are asked and told about the one that was checked: it is one change.

**What to do:** if one of these hooks relies on what another one did, or on the other not running, check the order. If you count on `account.update.before` for a password that is really written, use `account.update.after`.
