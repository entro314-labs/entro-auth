---
"entro-auth": patch
"@entro-auth/core": patch
---

In production, a link that carries a credential is no longer sent on a base URL that was only inferred from the request. Without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, the base URL is whatever host the request names, and whoever sends the request chooses it: a password reset requested with a forged `Host` header was emailed with a link to that host, which then received the token.

**What to do:** set `baseURL` (or `ENTRO_AUTH_URL`), or `baseURL.allowedHosts` for an app served on several hosts. Until then, with `NODE_ENV=production`, these answer with a server error and the message "Configure baseURL or allowedHosts to send credential links in production": password reset requests, email verification (on sign-up, on sign-in, when asked for, and when changing an email), account deletion confirmation and magic links. A sign-up that would send a verification email is refused before the user is created. Loopback hosts such as `localhost` keep working, and so does everything outside production.
