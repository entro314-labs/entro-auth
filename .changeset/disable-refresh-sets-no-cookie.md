---
"entro-auth": minor
"@entro-auth/dbsc": minor
---

BREAKING: Reading a session with `disableRefresh: true` never sets a cookie. Without a database and with `session.cookieCache.refreshCache` on, which is the default there, such a read still refreshed the cookies when they were due, and any read could clear cookies that were no longer valid, as the device-bound sessions plugin did with a cached copy from before the session was bound, and with the cookie of an offer to bind one.

**What to do:** nothing, unless a client passes `disableRefresh` on every read of a session that is kept in cookies only. Its cookies are then never renewed, and the person is signed out when they expire. Read the session without the flag somewhere that can set cookies, such as a route handler or the auth client in the browser.
