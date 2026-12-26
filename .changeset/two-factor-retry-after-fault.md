---
"entro-auth": patch
"@entro-auth/passkey": patch
---

When the server fails after a right second step and before the session is made and the password looked at a last time, such as a database write that did not go through, the sign-in can be tried again with another code or the passkey. It had to be started over with the password.

A failure after that, such as a trusted device that could not be stored, cannot be tried again, and leaves the session. A sign-in also has to be started over when a `session.create.before` hook returns `false`, or when it or a `session.create.after` hook answers with a 4xx error.
