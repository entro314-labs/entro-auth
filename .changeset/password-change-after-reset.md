---
"entro-auth": minor
---

BREAKING: A new password is refused when the password was changed after the request had checked what it is to replace. Somebody who knew the old password and was signed in could send `/change-password` at the moment its owner reset it, and take the account back. The last request to write won, whichever it was.

- `/change-password` answers `INVALID_PASSWORD`, unless the current password it was sent is good for the new hash as well.
- `/reset-password` answers `INVALID_TOKEN`, and a reset by email or phone code `INVALID_OTP`. That includes a password whose hash your application upgraded during the reset, as somebody signed in.
- `/set-password` answers `PASSWORD_ALREADY_SET` when the user has a credential account without a password, and another request stored one in it in the meantime. For a user who has no credential account it is as before: of two requests at the same moment, each makes one.

A request that is refused in this way ends no session.

The database adapters that come with Entro Auth compare the old password as part of the write: in the same statement, or on MySQL with the row locked. On PostgreSQL at `REPEATABLE READ`, a request that meets the other one at the same moment fails with a serialization error, answered with 500, and does not write either. The memory adapter, which is for development and tests, does not give this guarantee inside a transaction: a password that is saved while the transaction runs is still overwritten.

**What to do:** nothing in most applications. Ask for a new link or code when a reset is refused, as for one that has expired.
