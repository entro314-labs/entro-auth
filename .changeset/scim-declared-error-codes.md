---
"@entro-auth/scim": patch
---

The managed-connection calls (`auth.api.createSCIMManagedConnection` and its siblings) now raise every error with a declared code, exported as `SCIM_ERROR_CODES` and on the plugin as `$ERROR_CODES`: `SCIM_MANAGED_CONNECTION_NOT_FOUND`, `SCIM_MANAGED_CREDENTIAL_LIMIT_REACHED` and ten more. They carried a message only, so code that called them had to compare text. The messages are unchanged.
