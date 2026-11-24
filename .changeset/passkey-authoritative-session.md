---
"@entro314labs/entro-auth-passkey": patch
---

Read the session from the database when a passkey is deleted or renamed. A session that was revoked could still change passkeys from a browser holding a cached cookie.
