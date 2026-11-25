---
"@entro314labs/entro-auth": minor
---

Add `enforceOn` to the two-factor plugin. With `enforceOn: "all"`, an account with two-factor on is held to the second step on every way of signing in, not only a password sign-in: email OTP, magic link, social and SSO providers, One Tap, Sign-In with Ethereum, a phone code, and an email verification that signs in. A method that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address. The default stays `"credentials"`, which leaves those methods signing in without the second step.
