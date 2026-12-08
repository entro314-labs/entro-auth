---
"@entro314labs/entro-auth-core": minor
---

`@entro314labs/entro-auth-core/utils/ml-kem` adds `mlKem`, post-quantum key encapsulation (ML-KEM-768 and ML-KEM-1024, FIPS 203) to use instead of `rsa.encrypt`: generate and import keys, encapsulate and decapsulate a 32-byte shared key, as bytes or as a non-extractable `CryptoKey`.

It runs on the runtime's Web Crypto API (Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); elsewhere each call rejects with an error that says so.
