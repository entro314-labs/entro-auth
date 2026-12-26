---
"entro-auth": patch
"@entro-auth/core": patch
---

A new password no longer replaces one that was set after the old one was checked. Somebody who knew the old password and was signed in could send `/change-password` at the moment its owner reset it, and take the account back. That request is refused with `INVALID_PASSWORD` now, and ends no session. In the same way, a reset link is refused with `INVALID_TOKEN` when the password was changed since the link was checked. `/set-password` is refused with `PASSWORD_ALREADY_SET` when the user's credential account got a password in the meantime.

The adapters that come with Entro Auth compare the old password as part of the write: in the same statement, or on MySQL with the row locked. With a custom adapter this holds if its `updateMany` checks its conditions and writes in one step. On PostgreSQL at `REPEATABLE READ`, a request that meets the other one at the same moment fails with a serialization error, answered with 500, and does not write either.

`internalAdapter.updateAccount` and `internalAdapter.updatePassword` take the same optional `guard` as `updateUser`.
