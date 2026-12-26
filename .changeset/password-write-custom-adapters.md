---
"entro-auth": minor
"@entro-auth/core": minor
---

BREAKING: `/change-password`, `/set-password` and password resets write the password with a condition on the old one, which custom database adapters, database hooks and wrappers of the internal adapter get to see.

- They call the adapter's `incrementOne` with only a `set`, on the one account that counts, where they called `update` or, for a reset, `updateMany`. An adapter that does not implement `incrementOne` is served by a fallback that reads the row and calls `updateMany` with a condition on the id and on each field that it asks about or writes, `updatedAt` included, as it read them. It tries again when the row has changed, and fails with an error after five times, which is answered with 500.
- The number that `updateMany` returns there decides whether the password was written. An adapter built with `createAdapterFactory` already failed when that was not a number. When it is wrong, or the write fails after it went through, the account is read again and tells whether the new password is there.
- `internalAdapter.updateAccount` takes a third argument, the `guard` that `updateUser` has. A wrapper that passes on two arguments drops the condition without an error, and the last write wins again.
- A password reset calls `internalAdapter.updateAccount`, and no longer `updatePassword`. Its `account.update.after` hook is handed the account, where it was handed the number of rows, and a `where` with the account's id, where it had the user's.
- `internalAdapter.findCredentialAccount` reads with the adapter's `findMany`, where it called `findOne`.

Database hooks are not told the condition on the password.

**What to do:** in a wrapper of `updateAccount`, pass on every argument and return the result. If you wrap `updatePassword` to see password resets, wrap `updateAccount` too. In an `account.update.after` hook, read the user from the account's `userId`, or from `where` when you are handed a number.
