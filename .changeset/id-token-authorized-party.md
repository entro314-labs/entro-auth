---
"@entro-auth/core": patch
---

An ID token with more than one audience is now accepted only when its `azp` (authorized party) claim names one of the configured client IDs, as OpenID Connect Core requires. Before, a token issued to another client that also listed this one as an audience could sign a user in.
