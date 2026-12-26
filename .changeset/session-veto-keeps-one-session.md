---
"entro-auth": minor
---

BREAKING: A `session.delete.before` hook that returns `false` keeps the session it is asked about, and no other. When all sessions of a user were ended at once, by a password reset, a password change with `revokeOtherSessions`, `/revoke-sessions` or the admin plugin, one such answer kept every session, also those of somebody who should have been signed out.

With sessions in secondary storage and in the database, the kept session stays in both. The others are then ended one by one, and not by the time they were made: the cached copy of one that is written at that very moment, after it was ended, stays until it expires.

**What to do:** return `false` for every session that is to stay, if you relied on one answer for all of them.
