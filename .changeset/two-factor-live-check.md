---
"@entro314labs/entro-auth": minor
---

A second-factor code checked for a session that is already signed in now counts toward the account's lockout when it is wrong, and renews the session when it is right. `/two-factor/verify-totp`, `/two-factor/verify-otp` and `/two-factor/verify-backup-code` accepted such a request without counting failures, so a stolen session could guess the code with no limit but the rate limit. A right code from a signed-in session of an account with two-factor on now renews the session and answers with its new token, which gives such an account a step-up that does not need a second sign-in. It is the same session under a new token, so what was issued in it (an OAuth grant, for one) stays valid; the old token stops working, and a client that keeps the session token itself (a bearer token) must take the new one from the response.
