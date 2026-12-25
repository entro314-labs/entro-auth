---
"@entro-auth/oauth-provider": patch
---

A client whose stored key set is refused is now named in the log. A `jwks` over 100 keys or 64 KiB, or one that is not valid JSON, stops the client from authenticating with `private_key_jwt`; the client reads `invalid_client`, and the server now logs the client ID and the reason so the row can be repaired.
