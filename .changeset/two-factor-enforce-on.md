---
"@entro314labs/entro-auth": minor
---

Two-factor now holds back every way of signing in, not only a password. An account with two-factor on could be signed in to with an emailed code, a magic link, a social or SSO provider, One Tap, Sign-In with Ethereum or a phone code without the second step, so control of the mailbox or of a provider account with the same verified address was enough. Those are held back by default. A method that answers in JSON answers `twoFactorRedirect`; one that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address, which the page there has to act on. `twoFactor({ enforceOn: "credentials" })` keeps the earlier scope. An application that gated those paths itself should remove its gate or set that option.
