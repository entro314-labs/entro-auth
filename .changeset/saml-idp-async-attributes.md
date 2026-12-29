---
"@entro-auth/saml-idp": minor
---

A service provider's `attributes` function may answer with a promise, so an attribute can come from something the user's row does not hold, such as a verification kept in another table. A function that answered with a promise before sent no attributes at all.
