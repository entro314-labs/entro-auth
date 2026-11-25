---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-expo": minor
---

A sign-in held back for two-factor that answers with a redirect names the steps the account can take: `twoFactorMethods=totp,otp` beside `twoFactorRedirect=true`, the same list a JSON answer carries. The Expo client's `signIn.social` passes it on as `twoFactorMethods` in its data.
