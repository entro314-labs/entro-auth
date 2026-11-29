---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-iris": patch
---

A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.
