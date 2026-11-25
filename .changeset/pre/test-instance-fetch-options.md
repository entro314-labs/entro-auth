---
"@entro314labs/entro-auth": patch
---

`getTestInstance` keeps the `fetchOptions` a test passes in `clientOptions`, such as default headers. It replaced them with its own fetch implementation; it now adds that to them.
