---
"@entro-auth/opsisid": minor
---

Applications this server signs people in to can be told how well OpsisID identified the person. `opsisidAuthenticationContext()` gives `oauthProvider()` the `acr` of its ID tokens and `opsisidAuthnContext()` gives `samlIdp()` the `AuthnContextClassRef` of its assertions, each from the level of the person's stored verifications and a class you name per level. `getOpsisIDAssurance(auth, userId, { purpose })` returns that level for a claim or a check of your own.

A verification counts only when it is the person's own, has the purpose named, is decided and approved, carries a level and has not lapsed; the rows are read at every issuance. The class says who the person is, not how they signed in, so use class names of your own unless every way of signing in also meets the authentication rules of the scheme a name belongs to.
