---
"@entro-auth/saml-idp": minor
---

New package that makes the server a SAML 2.0 identity provider. With the `samlIdp()` plugin, your users sign in to Microsoft 365, Google Workspace, Okta, Salesforce, AWS and other SAML service providers with their Entro Auth session, started from the application or from your own launcher. Responses and assertions are signed and can be encrypted per service provider; incoming requests are checked against the SAML schemas and for replay and signature wrapping; Single Logout works in both directions. Service providers are set in code or managed at runtime through an API, and each organization can have its own identity provider with its own signing keys. On Cloudflare Workers it needs the `nodejs_compat` flag.
