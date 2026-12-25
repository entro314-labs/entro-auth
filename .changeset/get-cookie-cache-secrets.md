---
"entro-auth": patch
---

`getCookieCache` accepts a `secrets` option and reads `ENTRO_AUTH_SECRETS`. With only `ENTRO_AUTH_SECRETS` set it threw an error, and with `ENTRO_AUTH_SECRET` beside it, it rejected every cache. Like `entroAuth()`, it also falls back to `AUTH_SECRET`. It trusts a cache made with any secret it is given, so remove a secret that has leaked from the list.
