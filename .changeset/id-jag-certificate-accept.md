---
"@entro-auth/oauth-provider": minor
---

`oauthIdentityAssertionGrant()` can accept ID-JAGs bound to a client certificate (`cnf` with `x5t#S256`, RFC 8705), which it refused before. Set `getClientCertificateThumbprint` to tell the server which certificate the client presented over mutual TLS, for example from a header your proxy sets. A client whose authentication strategy already proves a certificate needs no option. A thumbprint that is not base64url SHA-256, from either, is logged and answers `server_error`. The access token is bound to the same certificate. Nothing is trusted by default: without a known certificate, or with another one, the request still fails with `invalid_grant`.
