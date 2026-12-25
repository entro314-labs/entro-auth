---
"@entro-auth/cli": minor
"@entro-auth/saml-idp": patch
---

A new command, `saml-idp check-config`, checks the `samlIdp()` options in your auth config without starting the application.

It lists every option the plugin refuses, or its warnings, what the identity provider and each service provider are set to do, and the dates and keys of their certificates. It exits with 1 when an option is refused or a certificate has expired, so it can run in CI before a deployment. It prints no private key and no secret, and does not query the database.
