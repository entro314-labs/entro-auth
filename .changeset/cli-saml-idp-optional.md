---
"@entro-auth/cli": minor
---

The `saml-idp` commands use the `@entro-auth/saml-idp` package of your project, so installing the CLI does not install it.

It is an optional peer dependency. `npx @entro-auth/cli@latest saml-idp` finds the package in the project it runs in. Outside a project, fetch both: `npx -p @entro-auth/cli@latest -p @entro-auth/saml-idp@latest entro-auth saml-idp`. When the package is missing, or is not the version the CLI needs, a command says what to install and exits with 2.
