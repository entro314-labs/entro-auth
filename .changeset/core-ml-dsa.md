---
"@entro314labs/entro-auth-core": minor
---

`@entro314labs/entro-auth-core/utils/ml-dsa` adds `mlDsa`, post-quantum signatures (ML-DSA-44, ML-DSA-65 and ML-DSA-87, FIPS 204) with the same shape as `ecdsa`: generate keys, import PKCS#8, SPKI and `AKP` JWKs (RFC 9964), sign and verify with an optional context, and export.

It runs on the runtime's Web Crypto API (Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); elsewhere each call rejects.
