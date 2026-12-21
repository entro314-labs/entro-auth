---
"entro-auth": patch
---

Generic OAuth providers configured with `discoveryUrl` now verify ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA` and ML-DSA). The discovery document's `id_token_signing_alg_values_supported` used to be passed to verification as it was, so any algorithm it named was accepted as long as the key set had a matching key; now only the listed algorithms it names are used, and the whole list applies when it names none of them or omits the field. `none` and `HS*` were already refused and still are. Compatibility: a provider whose ID tokens are signed with an algorithm outside the list, in practice one that labels Ed25519 keys `Ed25519` rather than `EdDSA`, now fails sign-in with a verification error; the common algorithms (RS256, PS256, ES256, ES384, ES512, EdDSA) are unaffected.
