---
"@entro-auth/api-key": patch
---

The session of an API key without an expiry now ends after `session.expiresIn` seconds. The value was read as milliseconds, so with the default of seven days `expiresAt` was about ten minutes ahead.
