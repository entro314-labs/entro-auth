---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-oauth-provider": minor
---

The JWT plugin signs with ML-DSA-65, a post-quantum signature, by default on runtimes whose Web Crypto API supports it (Node.js 24.7.0+, Deno 2.8.2+, Cloudflare Workers with `webcrypto_modern_algorithms`), and falls back to EdDSA with a start-up warning elsewhere.

A `keyPairConfig` you set is used as before. A deployment that already holds an EdDSA key keeps signing with it until that key expires; the upgrade guide shows how to move it. The OAuth provider's discovery document lists `EdDSA` beside `ML-DSA-65` in `id_token_signing_alg_values_supported`. To keep EdDSA, set `jwt({ jwks: { keyPairConfig: { alg: "EdDSA" } } })`.
