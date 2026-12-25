---
"@entro-auth/oauth-provider": patch
"entro-auth": patch
---

A request that carries an authorization request and only has its session refreshed on the way is no longer taken for a sign-in. Declining on the consent page always tells the client, where the page was shown again, and an endpoint such as `/link-social` gives its own answer.
