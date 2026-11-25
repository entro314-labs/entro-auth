---
"@entro314labs/entro-auth-iris": minor
---

The account security block keeps working after the session is a day old. Its `sessions` section read `/list-sessions`, which needs a fresh session, so `loadAccountSecurity` failed for a session past `session.freshAge`, and it put every session's token on the page. It now reads `/list-devices` and revokes by id: no token leaves the server, and a session of any age can load the page. The server needs this release of Entro Auth for those two endpoints.

`accountSecurityHandlers` and `accountProfileHandlers` take `onSessionNotFresh`, called when the server refuses a change with `SESSION_NOT_FRESH` (connecting a provider, adding a passkey, changing the address), so the page can send the person to sign in again. The handler still throws the server's message for the block to show.
