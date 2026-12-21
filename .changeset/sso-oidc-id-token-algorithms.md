---
"@entro-auth/sso": patch
---

OIDC SSO now verifies ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA`, `Ed25519` and ML-DSA), and refuses any other algorithm before looking up a key. It used to accept any algorithm the provider's key set had a key for, other than `none` and `HS*`. Compatibility: only a token signed with an algorithm outside the list is refused, and no algorithm a current identity provider is known to sign ID tokens with is outside it.
