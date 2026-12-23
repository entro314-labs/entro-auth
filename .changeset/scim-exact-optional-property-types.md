---
"@entro-auth/scim": patch
---

`scim()` can be listed in `plugins` by an application that compiles with `exactOptionalPropertyTypes`. Its schema was typed as "the managed connection table, or nothing", which TypeScript does not accept as a plugin schema under that option, so such an application had to cast the plugin.
