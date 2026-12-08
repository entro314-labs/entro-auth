---
"@entro314labs/entro-auth-core": patch
---

`verifyPassword` from `@entro314labs/entro-auth-core/utils/password` compares the derived key with the stored one in constant time (`timingSafeEqual` on Node.js and Cloudflare Workers, a constant-time loop elsewhere), so how long a check takes no longer depends on how much of the stored hash matches.
