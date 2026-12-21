---
"@entro-auth/agent-auth": minor
---

The Agent Auth plugin accepts ML-DSA host and agent keys (JWK key type `AKP`, RFC 9964) when `allowedKeyAlgorithms` lists `"ML-DSA-44"`, `"ML-DSA-65"` or `"ML-DSA-87"`. The default stays `["Ed25519"]`. ML-DSA is advertised in the discovery document and accepted only where the runtime's Web Crypto API verifies it (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with `webcrypto_modern_algorithms`); elsewhere it is dropped from the list with a warning. Keys sent in request bodies, carried in host JWTs or read from a JWKS URL are checked the same way, and a host that rotates to an ML-DSA key takes that key's JWK thumbprint as its ID.

A key that names no algorithm the plugin verifies is now refused instead of being verified as EdDSA: an unknown key type, a key whose `alg` does not match its `kty` and `crv` (for example an Ed25519 key with `alg: "ML-DSA-65"`), or an `AKP` key that carries its private seed. Registration and key endpoints answer `invalid_public_key` or `unsupported_algorithm`, an agent or host JWT made with such a key gets `401`, and introspection reports it as inactive. An `AKP` key sent to a deployment that does not allow ML-DSA now gets `unsupported_algorithm`, where it used to get `invalid_public_key`.
