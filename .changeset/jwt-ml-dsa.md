---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-oauth-provider": minor
---

The JWT plugin signs with ML-DSA (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, RFC 9964), a post-quantum signature, in `keyPairConfig` or `keyPairConfigs`. Its keys are published in the JWKS with `kty: "AKP"`, and an OAuth provider resource can pin its tokens to one with `signingAlgorithm`. It needs a runtime whose Web Crypto API supports ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); on any other the plugin refuses to start.
