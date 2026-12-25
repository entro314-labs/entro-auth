---
"@entro-auth/core": patch
"@entro-auth/mcp": patch
---

A DPoP-bound access token stays bound when the introspection endpoint is asked about it. `verifyAccessTokenRequest` with both a key set and `remoteVerify` replaced the payload it had verified with the introspection answer, and an answer without `cnf` turned the token into a plain bearer token: whoever held it could use it without the key. The verified `cnf.jkt` is now kept, and an answer that names another key is refused.

The new `dpop.required` option refuses an access token that is not DPoP-bound. `requireMcpAuth` turns it on by itself for a resource whose entry in `oauthProvider({ resources })` or `mcp({ resources })` sets `dpopBoundAccessTokensRequired: true`, so an unbound token for such a resource is now refused there; pass `dpop: { required: true }` for a resource that carries the flag only in the database.
