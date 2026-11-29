---
"@entro314labs/entro-auth": patch
---

A token refused for its issuer or audience is logged at warn level, with the value it carries and the one the server expects. It was a debug line, so two processes given `baseURL` with and without a trailing slash refused each other's tokens with nothing in the logs. The JWT page now says that both claims are `baseURL` exactly as written.
