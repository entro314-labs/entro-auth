---
"@entro314labs/entro-auth": patch
---

The JWT plugin's JWKS no longer gives a key minted for `keyPairConfigs` the curve of `keyPairConfig`. With `keyPairConfig: { alg: "EdDSA", crv: "Ed25519" }`, an RSA or ML-DSA key provisioned for a pinned `signingAlgorithm` was published with `crv: "Ed25519"`; it is now published without `crv`.
