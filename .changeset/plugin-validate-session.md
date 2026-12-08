---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
"@entro314labs/entro-auth-oauth-provider": minor
---

Plugin authors can now reject a resolved session with the new `validateSession` plugin option. Entro Auth calls it on every session lookup, including cookie-cache hits and endpoints that require a session, and before the multi-session, admin, one-time-token, and OAuth provider plugins reuse a stored session. A plugin that looks up a session itself can call `isSessionAccepted` from `@entro314labs/entro-auth/api` before issuing that session's cookies.

A rejected session counts as signed out: it is not refreshed, and its cookies are not re-issued. Signing out with a rejected session, or with one that could not be checked because its lookup failed, clears that browser's cookies and keeps the session stored, where sign-out used to delete it. The multi-session plugin skips rejected sessions when it lists, switches to, revokes, or signs out sessions, and a confirmed OAuth provider logout that finds only a rejected session clears the browser's cookies and keeps the session.

Apps without a plugin that sets `validateSession` keep the current behavior, except that redeeming a one-time token for an expired session no longer sets that session's cookie before failing, and a confirmed OAuth provider logout with no current session now clears the browser's session cookies.
