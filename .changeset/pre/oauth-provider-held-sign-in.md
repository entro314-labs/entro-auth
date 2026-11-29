---
"@entro314labs/entro-auth-oauth-provider": patch
---

An authorization request survives a provider sign-in that is held to a second step. The request rode the provider's state to the callback, but a callback that ends without a session lands on the application's own page, which cannot send the signed query with the second step, so the person finished signing in and the client never got its code. The request is now kept in a signed cookie for ten minutes when a provider callback ends without a session, and the request that does create the session continues the authorization and clears it.
