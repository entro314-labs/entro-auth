---
"@entro-auth/oauth-provider": minor
---

`oauthTokenExchange({ idJag })` can bind an ID-JAG to the certificate a client presented over mutual TLS. Set `bindClientCertificate` on an audience that accepts such ID-JAGs, and `idJag.getClientCertificateThumbprint` to tell the server which certificate the client presented. The ID-JAG then carries `cnf` with `x5t#S256`. A request with a DPoP proof is bound to the proof's key instead. A thumbprint that is not base64url SHA-256, such as a hex one from the option or from a client's authentication strategy, is logged and answers `server_error`. It is off by default, so ID-JAGs do not change until you turn it on.
