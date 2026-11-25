---
"@entro314labs/entro-auth-cloudflare": minor
---

New package for Cloudflare Workers. `perRequest` gives every request its own database connection and auth instance, since a Worker cannot use one request's socket in another and a client created at module level fails once two requests overlap. The `cloudflare()` plugin reads the visitor's address from `CF-Connecting-IP`, so the rate limit counts per visitor instead of counting everybody together.
