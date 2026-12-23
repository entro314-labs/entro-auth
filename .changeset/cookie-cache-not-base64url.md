---
"entro-auth": patch
---

A cookie cache value that is not base64url, or whose signature is not, is now ignored and the session is read from the database. Reading it threw, so a browser holding a mangled `session_data` cookie got a server error from every session request until the cookie was cleared.
