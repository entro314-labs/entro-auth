---
"entro-auth": patch
"@entro-auth/sso": patch
---

A sign-in whose state cannot be written now answers with the error meant for it: `Unable to create verification` for social and OAuth sign-in, `SSO_STATE_NOT_CREATED` for SAML. The failure escaped the handler that reports it, so the database's own error went out instead.
