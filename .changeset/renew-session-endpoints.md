---
"@entro314labs/entro-auth": minor
---

A signed-in user can make their session fresh again without signing in a second time. `POST /renew-session` (`authClient.renewSession({ password })`) takes the account's password, and the email OTP plugin adds `POST /email-otp/renew-session` (`authClient.emailOtp.renewSession({ otp })`) for a sign-in code sent to the account's own address. Both give the session a new token and keep its id and expiry, so what was issued in it stays valid, and both are rate limited as sign-in is.
