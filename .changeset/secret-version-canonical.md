---
"entro-auth": patch
---

A secret version in `secrets` or `ENTRO_AUTH_SECRETS` has to be written as a plain non-negative integer. `1x:secret` was read as version 1, and a version past JavaScript's safe integer range was accepted; both are refused at startup now, and a stored value whose envelope carries such a version is not taken for ciphertext.
