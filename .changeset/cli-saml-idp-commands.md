---
"@entro-auth/cli": minor
---

New commands for a SAML identity provider built with `@entro-auth/saml-idp`, under `npx @entro-auth/cli@latest saml-idp`:

- `decode` explains a captured SAMLRequest or SAMLResponse, from a URL, a form body, base64 or XML, and checks its signatures, dates and addressees as its receiver would. It decrypts an encrypted assertion when given the service provider's key.
- `inspect` reads an identity provider's metadata as a service provider does, and checks its schema, its URLs, its signature and the dates and keys of its certificates.
- `keygen` makes an RSA signing key and a self-signed certificate. The key goes to a file only its owner can read, or to standard output when asked with `--print-key`.
- `sp-from-metadata` prints an entry of the plugin's `serviceProviders` from a service provider's metadata, given as an https URL or a file.
- `smoke` sends a running identity provider about 20 requests, most of which it must refuse, and checks that it does. Nobody is signed in by it.

Commands that contact a server refuse private and local addresses unless given `--allow-private`, and never follow a redirect. All but `sp-from-metadata`, whose output is JSON already, take `--json`. Each exits with 1 when a check failed and 2 when it could not run.
