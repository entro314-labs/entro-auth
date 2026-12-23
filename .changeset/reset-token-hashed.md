---
"entro-auth": patch
"@entro-auth/core": patch
"@entro-auth/infra": patch
---

Password reset tokens are now stored as a hash. The token in the reset email no longer appears in the verification table or in secondary storage, so reading that data does not give anyone a working reset link. The emailed link, the `token` your `sendResetPassword` receives and the reset endpoints are unchanged.

A link sent before the upgrade keeps working until it expires. Upgrade every server that shares the verification storage together: a server on an earlier version cannot redeem a token issued by this one. If your own code looks reset tokens up by `reset-password:<token>`, use `findResetPasswordVerification` from `@entro-auth/core/utils/reset-password-token`, as the infrastructure plugin now does.
