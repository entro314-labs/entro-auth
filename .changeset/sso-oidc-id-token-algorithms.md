---
"@entro-auth/sso": patch
---

OIDC SSO now verifies ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA` and ML-DSA). It used to accept any algorithm the provider's key set had a key for, other than `none` and `HS*`. Compatibility: an identity provider whose ID tokens are signed with an algorithm outside the list, in practice one that labels Ed25519 keys `Ed25519` rather than `EdDSA`, now fails sign-in; the common algorithms (RS256, PS256, ES256, ES384, ES512, EdDSA) are unaffected.
