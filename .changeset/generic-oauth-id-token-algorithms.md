---
"entro-auth": patch
---

Generic OAuth providers configured with `discoveryUrl` now verify ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA`, `Ed25519` and ML-DSA). The discovery document's `id_token_signing_alg_values_supported` used to be passed to verification as it was; now only the listed algorithms it names are used, and the whole list applies when it names none of them or omits the field. `none` and `HS*` were already refused and still are. Compatibility: only a token signed with an algorithm outside the list is refused, and no algorithm a current provider is known to sign ID tokens with is outside it.
