---
"@entro314labs/entro-auth-iris": minor
---

The Iris `AccountSecurity` handlers can ask "is it you?" with a code sent to the account's own address. Set `emailCode` in the options (the server needs the `emailOTP` plugin, the client `emailOTPClient`): `loadAccountSecurity` then lists `"email-code"` among `identityWays`, and `accountSecurityHandlers` adds `onSendIdentityCode`. It is the way an account without a password has, one made through a provider or with a passkey; such an account could only be shown the refusal before. Refresh your copy of the `AccountSecurity` block and of `lib/auth-flow` from Iris UI when you take this release, also if you do not set `emailCode`: `IdentityWay` has a member an older copy does not know, so the data of `loadAccountSecurity` no longer typechecks against it.
