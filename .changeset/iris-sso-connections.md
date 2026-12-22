---
"@entro-auth/iris": minor
---

`loadSsoConnections` and `ssoConnectionsHandlers` connect the Iris UI `SsoConnections` block to `ssoClient`: an organization's OpenID Connect and SAML providers, the app's own addresses to give the provider before a connection exists, the DNS records that prove its domains, and removing one. A refusal about one field of the form, such as an issuer the server does not trust, is thrown as a `FieldError` for that field, and nothing the handlers answer or load holds the client secret. The contract gains `FieldError` and `fieldError`.
