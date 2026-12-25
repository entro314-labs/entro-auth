---
"@entro-auth/saml-idp": patch
---

A new entry, `@entro-auth/saml-idp/tools`, exports the parsers, checks and signature verifier the identity provider applies to messages and metadata, for tools that inspect an identity provider from outside. The `saml-idp` commands of `@entro-auth/cli` are built on it. An application does not need it, and it may change in any release.
