---
"@entro314labs/entro-auth-call": patch
---

The Node.js adapter passes each `Set-Cookie` header to the response as the `Response` holds it, instead of re-splitting a comma-joined header, and no longer depends on `set-cookie-parser`.
