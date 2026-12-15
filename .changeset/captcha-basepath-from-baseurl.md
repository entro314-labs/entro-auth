---
"entro-auth": patch
---

CAPTCHA now protects configured endpoints under the resolved auth base path, including custom paths in `baseURL` or `ENTRO_AUTH_URL`. Existing endpoint paths and wildcard patterns that include the mount path continue to work.
