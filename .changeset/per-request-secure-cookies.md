---
"@entro-auth/core": minor
"entro-auth": minor
---

`advanced.useSecureCookies` now also takes `"auto"` or a function `(request) => boolean`, which decide `Secure` and the `__Secure-` prefix for each request instead of once from `baseURL`. An instance reachable over `https` and a plain `http` address at the same time (a LAN or VPN address beside a TLS proxy) used to set `__Secure-` cookies on `http`, which browsers refuse, so sign-in never stuck there. It applies to the HTTP handler and to `auth.api` calls that pass `request` or `headers`; unset or a boolean behaves as before.
