---
"@entro314labs/entro-auth-oauth-provider": minor
"@entro314labs/entro-auth-mcp": minor
---

`oauthProviderResourceClient` now defaults `verifyOptions.typ` to `at+jwt` when it checks a JWT's signature, and `requireMcpAuth` requires it during signature verification, so both reject other JWTs, such as session JWTs signed with the same keys, with `401 invalid_token` (RFC 9068 §4). Before, such a JWT passed when its signature, `iss`, and `aud` matched.

**Breaking:** a JWT without `typ: at+jwt` that passed signature verification now fails. Tokens the OAuth provider issues already carry it. To accept another issuer's tokens in the resource client, pass that issuer's value as `verifyOptions.typ`; for `requireMcpAuth`, verify such tokens with `verifyAccessTokenRequest` from `@entro314labs/entro-auth/oauth2`, which checks `typ` only when you pass it.
