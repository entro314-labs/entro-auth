---
"@entro-auth/call": patch
---

Signing and verifying cookies no longer imports the HMAC key on every call. Keys imported from string secrets are cached (up to 64, least recently used first out), and concurrent calls for the same secret share one import. This saves one to three key imports on each session read.
