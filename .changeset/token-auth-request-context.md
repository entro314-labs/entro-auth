---
"@entro314labs/entro-auth-core": minor
"@entro314labs/entro-auth": minor
---

Custom token endpoint authentication hooks now receive `endpointType`, which is `"token"` for token requests and `"pushed_authorization_request"` for pushed authorization requests, so a hook can authenticate each one the way the provider expects. Hooks and client assertion getters also receive the authorization server's `issuer` when Entro Auth knows it.
