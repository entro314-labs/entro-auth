---
"entro-auth": patch
---

A password reset, and a password change that revokes the other sessions, revoke them a second time once the new password is saved. A session made with the old password between the first revocation and the save stayed.

Not covered, with sessions in secondary storage: a session that a simultaneous sign-in dropped from the user's list there. A password change does not find it the second time, and a reset misses it only if it was made in the very millisecond of the second revocation.

A `session.delete.before` hook that keeps a session by returning `false` is asked about it twice in such a request, once for each revocation.
