---
"entro-auth": patch
---

A two-factor one-time code stored through your own `storeOTP.encrypt` now verifies when the stored value contains a colon, as many ciphertext formats do (`iv:ciphertext`). The stored value was cut at its first colon to separate the attempt counter, so `decrypt` received half of it and every code was refused. It is now cut at the last one.
