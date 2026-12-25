---
"@entro-auth/scim": patch
---

A SCIM request refused by a size limit is now logged, with the `patch` option that raises the limit. The directory that sent the request reads the SCIM error, but whoever runs the server only saw that provisioning had stopped. The warning names the limit that was hit, such as "SCIM PATCH exceeds the maximum of 2000 operations", and the option to raise, such as `patch.maxOperations`.
