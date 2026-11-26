---
"@entro314labs/entro-auth-iris": minor
---

`signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`: where the browser lands when a provider refuses the sign-in or the connection, with the reason in `error`. They passed `callbackURL` only, so a refusal such as `PROVIDER_NOT_LINKED` or `email_does_not_match` landed on the server's own English error page.
