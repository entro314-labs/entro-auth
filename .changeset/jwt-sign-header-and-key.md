---
"@entro314labs/entro-auth": minor
---

`auth.api.signJWT` can now set the token's `typ` and `cty` header and choose the signing key with `signingKeyId` or `signingAlgorithm`. The plugin still sets `alg` and `kid` from the selected key, and a `header` with any other member is rejected with a 400 error. `signingAlgorithm` accepts every algorithm the plugin signs with, ML-DSA included. With a custom `jwt.sign` function, the header and the key selection are passed to that function.
