---
"@entro-auth/oauth-provider": patch
---

Server metadata now lists `id_jag_signing_alg_values_supported: ["RS256"]` when ID-JAGs are signed with RS256, and leaves the field out for any other algorithm, as draft-ietf-oauth-identity-assertion-authz-grant requires the list to include RS256. An `idJag.signingAlgorithm` that neither `jwks.keyPairConfig` nor `jwks.keyPairConfigs` names now logs a warning at start-up instead of failing silently until the first request.
