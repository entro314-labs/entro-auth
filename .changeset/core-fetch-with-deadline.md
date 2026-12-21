---
"@entro-auth/core": patch
---

`@entro-auth/core/oauth2` now exports `fetchWithDeadline` and `DEFAULT_OAUTH_FETCH_TIMEOUT_MS`, the 10 second deadline Entro Auth puts on requests to identity providers, and `ASYMMETRIC_SIGNING_ALGORITHMS`, `isAsymmetricSigningAlgorithm` and `idTokenAlgorithmsFromDiscovery`, the allow-list of algorithms it verifies provider ID tokens with (`Ed25519` included, per RFC 9864). Plugins can use them instead of their own timers and algorithm lists.
