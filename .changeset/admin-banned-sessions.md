---
"@entro314labs/entro-auth": patch
---

The admin plugin now refuses the sessions of a banned user at their next lookup, through `validateSession`, instead of only stopping new sign-ins.

A ban written to the user without `banUser` (which also revokes sessions), and a call made through `auth.api.$asUser`, no longer get through while the ban lasts; a ban whose `banExpires` has passed no longer counts, as at sign-in. The check reads the copy of the user that comes with the session and costs no query, so with the cookie cache on, a cached copy written before the ban is accepted until it expires (`session.cookieCache.maxAge`), as a revoked session is.
