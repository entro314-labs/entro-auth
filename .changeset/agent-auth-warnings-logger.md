---
"@entro-auth/agent-auth": patch
---

The Agent Auth plugin's warnings now go through the Entro Auth logger instead of `console.warn`, so `logger.level`, `logger.disabled` and a custom `logger.log` apply to them. The warnings are the same: replay protection turned off with `dangerouslySkipJtiCheck`, proof of presence without the passkey plugin, in-memory JTI or JWKS caches while secondary storage is configured, and capability names accepted unchecked. The `dangerouslySkipJtiCheck` warning is now written when the auth instance initializes rather than when the plugin is created.
