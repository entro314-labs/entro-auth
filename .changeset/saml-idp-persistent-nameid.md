---
"@entro-auth/saml-idp": minor
---

`persistentNameId` and `identifierSecret` are exported, so an application can compute the persistent NameID a service provider receives in SAML assertions and send the same value elsewhere, such as the `userName` or `externalId` it provisions to that service provider. `identifierSecret` accepts `{ context }` with the auth context as well as an endpoint context.
