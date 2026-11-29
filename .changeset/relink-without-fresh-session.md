---
"@entro314labs/entro-auth": minor
---

Going back to a provider that is already linked no longer needs a fresh session. Asking for more scopes goes through `linkSocial`, which wants a session that signed in recently, so a person granting one more permission was sent to sign in again. For a provider the account already has exactly one link to, the request is let through and bound to that account: if the provider comes back with another account, or the account was unlinked meanwhile, the callback refuses with the new `account_does_not_match` and changes nothing. Linking a provider that is not linked, a second account of the same provider, and linking with an `idToken` need a fresh session as before.
