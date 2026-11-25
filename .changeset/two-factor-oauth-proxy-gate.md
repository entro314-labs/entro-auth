---
"@entro314labs/entro-auth": patch
---

A provider sign-in finished through the OAuth proxy is held to the second step. The proxy completes the sign-in on its own endpoints (`/callback/:id/oauth-proxy` and the deprecated `/oauth-proxy-callback`), which the two-factor plugin's list of sign-in paths left out, so with the proxy in use an account with two-factor on was signed in by the provider alone.
