---
"@entro-auth/scim-provisioning": patch
---

Every error the outbound provisioning plugin raises now carries a declared code, such as `SCIM_PROVISIONING_TARGET_NOT_FOUND`, `SCIM_PROVISIONING_CREDENTIALS_UNREADABLE` or `SCIM_PROVISIONING_CONFIRMATION_REQUIRED`. They are exported as `SCIM_PROVISIONING_ERROR_CODES` and on the plugin as `$ERROR_CODES`. Its errors had a message only, so an administration screen could tell them apart by text alone. The messages are unchanged.
