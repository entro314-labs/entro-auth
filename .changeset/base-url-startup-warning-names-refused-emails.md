---
"entro-auth": patch
---

The startup warning for a missing base URL now says, in production, that emails carrying a link are refused until one is set. Password reset, email verification, account deletion and magic link emails answer a server error without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, and until now the log said so only when the first such request arrived.
