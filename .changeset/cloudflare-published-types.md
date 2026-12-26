---
"@entro-auth/cloudflare": patch
---

The published types of `@entro-auth/cloudflare` no longer carry a copy of the main package's types. One name in that copy pointed nowhere, so the context that `cloudflare()` receives in `init` was untyped for an application that checks library files.
