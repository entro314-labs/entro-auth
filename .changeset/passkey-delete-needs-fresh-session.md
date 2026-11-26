---
"@entro314labs/entro-auth-passkey": minor
---

Removing a passkey now needs a fresh session, as adding one already did. `/passkey/delete-passkey` from a session that signed in longer ago than `session.freshAge` answers 403 `SESSION_NOT_FRESH`. Before, a stale session could take away a way in that it could not have added. Handle the refusal as for the other fresh-session routes: have the person prove who they are again, then repeat the request. The Iris `AccountSecurity` block already asks "is it you?" for it. An account that has neither a password nor two-factor can answer there only where the app offers a code by email (`emailCode`, with the `emailOTP` plugin); elsewhere it signs in again first.
