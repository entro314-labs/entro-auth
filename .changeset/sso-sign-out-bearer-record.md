---
"@entro-auth/sso": patch
---

Signing out with a bearer token no longer removes the SAML single-logout record of another session whose cookie came with the request. That session stayed signed in, but the identity provider's logout could no longer end it.
