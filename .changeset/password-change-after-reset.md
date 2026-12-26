---
"entro-auth": patch
"@entro-auth/core": patch
---

A new password no longer replaces one that was set after the old one was checked. Somebody who knew the old password and was signed in could send `/change-password` at the moment its owner reset it, and take the account back. That request is refused with `INVALID_PASSWORD` now, and ends no session. In the same way, a reset link is refused with `INVALID_TOKEN` when the password was changed since the link was checked, and one of two first passwords sent to `/set-password` at once with `PASSWORD_ALREADY_SET`.

The old password is compared by the database, in the statement that writes the new one, with every adapter that comes with Entro Auth. For a custom adapter this holds if it implements `incrementOne`, or if its `updateMany` checks its conditions and writes in one step. PostgreSQL at `REPEATABLE READ` or stricter answers such a request with a serialization error instead, and does not write either.

`internalAdapter.updateAccount` and `internalAdapter.updatePassword` take the same optional `guard` as `updateUser`.
