---
"entro-auth": patch
---

A sign-in with the old password can no longer end in a session that outlasts a password reset, or a password change that revokes the other sessions. One that was under way at that moment could, whichever of the two finished first. The sessions are revoked a second time once the new password is saved, and signing in by email, username or phone number looks at the password again when its session is there: if it was replaced, the session is deleted and the sign-in refused like one with a wrong password.

This reads the account from the database once more for each password sign-in. If your sign-ins read from a replica that lags behind, a sign-in can still miss a password that was replaced within that lag.

A `session.delete.before` hook that keeps a session by returning `false` is asked about it twice in such a request, once for each revocation.
