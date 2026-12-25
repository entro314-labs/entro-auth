---
"entro-auth": patch
---

The warning that rate limiting could not find a client IP is no longer spent on a path a custom rule exempts. It is logged once, so a request to an exempt path used it up and the first limited path went without it.
