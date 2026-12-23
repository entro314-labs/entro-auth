---
"entro-auth": patch
---

A wildcard pattern in `trustedOrigins` that ends in a path, such as `https://example.com/**`, now trusts only `https://example.com`. The pattern was matched against the whole origin, so it also trusted look-alike hosts such as `https://example.com.other.test` and other ports. For `http://` and `https://` the scheme and the host are now matched separately and the pattern's path is ignored, as the URL's path already was; `https://*.example.com/*` therefore matches `https://api.example.com`. If you list such a pattern, nothing needs changing.
