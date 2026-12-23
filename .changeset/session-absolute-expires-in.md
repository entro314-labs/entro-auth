---
"entro-auth": minor
"@entro-auth/core": minor
---

The new `session.absoluteExpiresIn` ends a session a fixed number of seconds after it was made, however active it is. `expiresIn` and `updateAge` still decide when an idle session ends, but a refresh no longer extends a session, or its cookie, past the absolute limit. The option is off by default.

A session that exists when you turn it on is no longer refreshed and ends at its stored expiry.
