---
"entro-auth": minor
---

BREAKING: A `session.delete.before` hook that returns `false` keeps the session it is asked about, and no other. When several sessions were ended at once, by a password reset, a password change with `revokeOtherSessions`, `/revoke-sessions`, the admin plugin or signing out with the multi-session plugin, one such answer kept all of them, also those of somebody who should have been signed out.

When a hook keeps a session, the others are ended by their ids: one that is made while the hooks are asked is not among them. With sessions in secondary storage and in the database, the kept session stays in both, and there is no cutoff by time in that case: the cached copy of a session that is written once more after it was ended stays until it expires.

**What to do:** return `false` for every session that is to stay, if you relied on one answer for all of them.
