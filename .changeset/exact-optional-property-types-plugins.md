---
"@entro-auth/agent-auth": patch
"@entro-auth/saml-idp": patch
"@entro-auth/scim-provisioning": patch
"@entro-auth/core": patch
"entro-auth": patch
---

An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.
