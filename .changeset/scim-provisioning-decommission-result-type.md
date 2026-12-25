---
"@entro-auth/scim-provisioning": patch
---

`auth.api.scimProvisioningDecommission` is now typed with everything it answers. Its type named `decommission` only, so the `accounts`, `groups` and `shared` of a preview, and the `forgotten` and `skipped` of `forget`, could be read only through a cast. The type is exported as `SCIMProvisioningDecommissionResult`; narrow it with `"accounts" in result` or `"forgotten" in result`.
