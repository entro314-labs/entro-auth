---
"entro-auth": minor
---

BREAKING: A new password is refused when the password was changed after the request had checked what it is to replace. Somebody who knew the old password and was signed in could send `/change-password` at the moment its owner reset it, and take the account back. The last request to write won, whichever it was.

- `/change-password` answers `INVALID_PASSWORD`, unless the current password it was sent is good for the new hash as well.
- `/reset-password` answers `INVALID_TOKEN`, and a reset by email or phone code `INVALID_OTP`. That includes a password whose hash your application upgraded during the reset, as somebody signed in.
- `/set-password` answers `PASSWORD_ALREADY_SET` when another request stored a first password in the meantime.

A request that is refused in this way ends no session, with one exception: a reset for a user who had no password, when another request stores the first one at the same moment.

Two requests that each store a first password at the same moment both make an account for it. The older account stays and the other is deleted. The one that was deleted can have been answered with success before: a request that ends before the other one has stored its account does not see it, and the other's can still be the older, since its time is taken before it is stored and by the clock of its own server.

The adapters that come with Entro Auth compare the old password as part of the write: in the same statement, on MySQL with the row locked, and in the memory adapter at the write and again when the transaction is applied. On PostgreSQL at `REPEATABLE READ`, and with the memory adapter, a request that meets the other one at the same moment can fail with an error, answered with 500, and does not write either.

**What to do:** nothing in most applications. Ask for a new link or code when a reset is refused, as for one that has expired.
