---
"entro-auth": patch
---

Sessions made with the old password while it is being replaced are now looked for twice. A password reset, and a password change that revokes the other sessions, revoke them a second time once the new password is saved. Signing in by email, username or phone number looks at the password again when its session exists: if it was replaced, the session is deleted and the sign-in refused like one with a wrong password.

Not covered, with sessions in secondary storage: a session that a simultaneous sign-in dropped from the user's list there. A password change does not find it the second time, and a reset misses it only if it was made in the very millisecond of the second revocation.

This reads the account from the database once more for each password sign-in. If your sign-ins read from replicas that lag behind, a sign-in can still miss a password that was replaced within that lag, and one with the new password can be refused until every replica has it.

A `session.delete.before` hook that keeps a session by returning `false` is asked about it twice in such a request, once for each revocation.
