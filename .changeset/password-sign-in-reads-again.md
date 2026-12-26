---
"entro-auth": minor
---

BREAKING: Signing in with a password, by email, username or phone number, reads the account from the database again once the session exists. If the password was replaced in the meantime, the session is deleted and the sign-in refused like one with a wrong password. Such a sign-in could end in a session that outlasted a password reset.

- If the second read comes from a replica that lags behind, a sign-in with the right password can be refused with 401. If the read fails, the sign-in answers 500.
- The session of a refused sign-in is made and then deleted, so it goes through your `session.create` and `session.delete` hooks. If a `session.delete.before` hook keeps it, a warning is logged. Its token is given to nobody.
- If your application upgrades a password's hash as somebody signs in, the password is verified a second time, against the new hash.

**What to do:** read accounts from the primary database when people sign in, or keep the lag of your replicas shorter than a sign-in takes. Expect session hooks to run for a sign-in that is refused.
