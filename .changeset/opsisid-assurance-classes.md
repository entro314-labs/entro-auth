---
"@entro-auth/opsisid": minor
---

`getOpsisIDAssurance(auth, userId, { purpose })` returns the level a person's stored OpsisID verifications support at that moment, for a server that signs people in to other applications and wants to tell them how well the person was identified. Read it in the OAuth provider's `customIdTokenClaims` and in a SAML service provider's `attributes` function, which both run at every issuance, so a level that lapses or is withdrawn stops being told at once.

A verification counts only when it is the person's own, has the purpose named, is decided and approved, carries a level and has not lapsed; only the purposes OpsisID grades carry one. The level says who the person is, not how they signed in, so it does not belong in `acr` or in a SAML `AuthnContextClassRef`.
