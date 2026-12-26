---
"entro-auth": patch
"@entro-auth/call": patch
---

A bearer token that the session cookie could not hold, with a part too many or a signature without its padding, no longer hides the session cookie sent beside it. Such a request was refused, and a sign-out answered success without ending any session.
