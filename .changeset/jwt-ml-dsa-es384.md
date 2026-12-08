---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-oauth-provider": patch
---

The JWT plugin can sign with ES384 (ECDSA on P-384), and OAuth provider resources accept it as `signingAlgorithm`.

ID tokens signed with an ML-DSA key carry an `at_hash` computed with SHAKE256, as the OpenID Connect Token Hash Algorithms draft specifies, and ES384/PS384/RS384 use SHA-384. The `at_hash` for every other algorithm is unchanged.

Custom key stores can omit the stored algorithm for P-384 and ML-DSA keys. The plugin reads it from the public key.
