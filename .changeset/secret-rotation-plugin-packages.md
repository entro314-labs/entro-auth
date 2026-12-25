---
"@entro-auth/dbsc": patch
"@entro-auth/infra": patch
"@entro-auth/oauth-provider": patch
"@entro-auth/passkey": patch
"@entro-auth/saml-idp": patch
---

What these plugins signed before a new secret was added to `secrets` keeps working while the earlier secret stays configured: device-bound sessions, which were signed out, passkey challenges, authorization requests waiting at the login or consent page of the OAuth provider and its logout confirmation, and SAML sign-ins waiting for their user. `dash()` still names the person in the sign-out event of such a session.
