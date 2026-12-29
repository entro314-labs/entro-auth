---
"@entro-auth/sso": minor
"@entro-auth/iris": minor
---

`/sso/test-provider` (`auth.api.testSSOProvider`, `authClient.sso.testProvider`) checks a stored connection without signing anyone in, for a "Test connection" button. For OIDC the server fetches the discovery document under the same rules as at registration: trusted origins, no private address, no redirect, the same deadline. A connection that holds all its endpoints signs people in without that document, so for one of those the document's absence is reported as an optional check and the stored endpoints are held to the address rules. What the connection proves itself to the provider with is checked as well: a stored client secret has to be readable, and a `private_key_jwt` connection has to have a key to sign with, so a connection that would fail every sign-in at the token endpoint does not pass. A connection with no configuration at all fails. For SAML nothing is requested: the configuration is read, its addresses are checked against `saml.allowedOrigins`, and the signing certificates' dates are compared with today. The answer is `{ providerId, ok, checks }`, each check with a code when it failed and never with text from the identity provider. Whoever may update a connection may test it, at most 10 times a minute.

`ssoConnectionsHandlers` from `@entro-auth/iris` fills the Iris UI block's `onTest` with it, for a client that has `sso.testProvider`: the block's Test button resolves when the connection passes and shows why in words when it does not, with the server's code on the error.
