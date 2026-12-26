---
"entro-auth": minor
---

BREAKING: Once the new password of a reset is saved, the rest of the reset is done whatever fails. The `onPasswordReset` callbacks and, for a reset by email code, marking the address as verified also run when an `account.update.after` or `session.delete.after` hook has failed, or when only the removal of the sessions from secondary storage did. They were skipped. The request answers 500, and no longer with the error of the hook, which could read as a reset that was refused.

The same goes for a reset that may have been saved: on an adapter without transactions, when the connection breaks during the write and the account cannot be read afterwards either.

**What to do:** refuse a reset in `account.update.before` or in a `hooks.before`, not in a hook that runs after the password is saved. If your `onPasswordReset` callback assumes that all of your hooks went through, check that.
