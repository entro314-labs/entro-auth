---
"@entro314labs/entro-auth-iris": minor
---

The Iris UI `AccountSecurity` block can answer `SESSION_NOT_FRESH` in place. A change the server refuses because the session signed in too long ago (connecting a provider, adding a passkey) now throws an `Error` named `IdentityRequired`; `loadAccountSecurity` answers `identityWays` (the password, or with two-factor on a passkey, the authenticator's code and a backup code) and `accountSecurityHandlers` answers `onConfirmIdentity`, which renews the session. With a copy of the block that has the two props, it asks "is it you?" in a dialog and makes the change again.

Passing `onSessionNotFresh` keeps what happened before: it is called, the error keeps its plain name and the block does not ask. `loadAccountSecurity` now always answers `identityWays`, and reads the account's linked accounts for it when two-factor is off. The client needs `renewSession`, which every Entro Auth client has.
