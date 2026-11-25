---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-i18n": patch
---

The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.
