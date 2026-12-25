---
"@entro-auth/sso": patch
---

SSO now reports `oidc_endpoint_redirect` when an OpenID Connect endpoint answers with a redirect on Cloudflare Workers, Deno, or another runtime that hides the redirect's status, as it already did on Node.js. On those runtimes a redirecting discovery, token, UserInfo or JWKS endpoint came back as an unexplained failure, or as an empty answer that was read as a provider without keys.
