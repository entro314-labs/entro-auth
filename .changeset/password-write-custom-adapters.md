---
"entro-auth": minor
"@entro-auth/core": minor
---

BREAKING: `/change-password`, `/set-password` and password resets write the password with a condition on the old one, which custom database adapters and wrappers of the internal adapter get to see.

- `/change-password` and `/set-password` call the adapter's `incrementOne` with only a `set`, where they called `update`. An adapter that does not implement it is served through its `updateMany`.
- Password resets call `updateMany` with one more condition, on `password`. Its result is read now: an adapter that does not return the number of rows it changed has every reset refused.
- `internalAdapter.updateAccount` and `internalAdapter.updatePassword` take a third argument, the `guard` that `updateUser` has, and `updatePassword` resolves to the number of accounts written, or to `null` when a hook vetoed it. A wrapper that passes on two arguments drops the condition without an error, and the last write wins again.

Database hooks are not told the condition: the `where` of an `account.update.after` hook only says which account was written.

**What to do:** return the number of changed rows from `updateMany`, as the adapter guide says, and check the conditions and write in one step. In a wrapper of these two functions, pass on every argument and return the result.
