---
"@entro-auth/dbsc": patch
---

A session used through a bearer token is no longer offered to the browser for binding when the request that carried the token renews it, such as a password change that revokes the other sessions. The browser could bind it, after which the client that held the token was refused, and a browser signed in as somebody else was given its cached session.
