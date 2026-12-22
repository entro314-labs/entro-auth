---
"@entro-auth/iris": minor
---

`loadScimTokens` and `scimTokensHandlers` connect the Iris UI `ScimTokens` block to the managed connection catalog of `@entro-auth/scim`, on the server: the SCIM base URL, each token's state, expiry and last use, a new token answered once, and revoking one. The first token creates the organization's connection and later ones are added to it.
