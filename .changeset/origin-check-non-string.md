---
"entro-auth": patch
---

`originCheck` refuses a URL that is not a string with `403 INVALID_CALLBACK_URL` instead of failing with a server error. The function you pass it may now return any value, so it can read an unchecked body.
