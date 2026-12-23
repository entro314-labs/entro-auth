---
"@entro-auth/oauth-provider": patch
---

A client's key set is now limited to 100 keys and 64 KiB of UTF-8 JSON, whether it is given inline as `jwks` or fetched from `jwks_uri`: at registration, on update, on key rotation and when an assertion is checked. A stored `jwks` that is not valid JSON, or is over a limit, now answers `400 invalid_client` where it answered a 500.

A client whose stored inline `jwks` is over 100 keys or 64 KiB can no longer authenticate until its key set is replaced.
