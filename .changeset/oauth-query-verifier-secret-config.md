---
"@entro-auth/oauth-provider": patch
---

`verifyOAuthQueryParams` also takes the `secretConfig` of `await auth.$context`, so a consent page of your own accepts a query signed with any configured secret. A single secret works as before.
