---
"@entro314labs/entro-auth": patch
---

The JWT client plugin keeps the token an application sends its own API. `authClient.getJwt()` answers the token asked from the session at `/token`, kept until shortly before it runs out (`renewBefore`, 30 seconds by default), with one request shared by calls made together. It answers `null` when nobody is signed in and throws when the server cannot be asked, so a failing server is not mistaken for being signed out. The kept token is dropped after any request of the client that changes something, and by `forgetJwt()`.
