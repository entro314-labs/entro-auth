---
"entro-auth": patch
---

`/two-factor/get-totp-uri` now names the `issuer` set on the two-factor plugin, as enrollment does. It named the app instead, so the address read again did not match the one first shown and an authenticator app could list the account twice.
