---
"@entro314labs/entro-auth-oauth-provider": minor
---

The OAuth provider accepts ML-DSA client keys for `private_key_jwt` when its runtime can verify them (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag): an `AKP` key in `jwks` or at `jwks_uri` that names `ML-DSA-44`, `ML-DSA-65` or `ML-DSA-87` in `alg`. On those runtimes the metadata lists the three among the endpoints' signing algorithms; on any other, nothing changes.
