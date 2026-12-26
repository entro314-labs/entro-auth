---
"entro-auth": patch
"@entro-auth/passkey": patch
---

When the server fails after a right second step, such as a database write that did not go through, the sign-in can be tried again with another code or the passkey. It had to be started over with the password. A sign-in that a `session.create.before` hook refuses still has to be started over.
