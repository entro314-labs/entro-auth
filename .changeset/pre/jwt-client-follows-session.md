---
"@entro314labs/entro-auth": patch
---

`getJwt` drops its kept token when the client's session changes to another person or ends. A sign-in as somebody else in another tab made no request in this one, so the token went on naming the previous person until it ran out; an application had to call `forgetJwt()` itself on a session change.
