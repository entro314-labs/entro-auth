---
"@entro-auth/sso": minor
---

`/sso/test-provider` (`auth.api.testSSOProvider`, `authClient.sso.testProvider`) checks a stored connection without signing anyone in, for a "Test connection" button. For OIDC the server fetches the discovery document under the same rules as at registration: trusted origins, no private address, no redirect, the same deadline. For SAML nothing is requested: the configuration is read, its addresses are checked against `saml.allowedOrigins`, and the signing certificates' dates are compared with today. The answer is `{ providerId, ok, checks }`, each check with a code when it failed and never with text from the identity provider. Whoever may update a connection may test it, at most 10 times a minute.
