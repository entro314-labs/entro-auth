---
"@entro-auth/cli": minor
---

A new command, `saml-idp request`, makes a sign-in request of a service provider, to try a SAML identity provider by hand.

It prints a URL to open in a browser or, with `--binding post`, an HTML page whose button sends the request. The command itself only fetches the identity provider's metadata. `--sign-key` signs the request with the service provider's private key. Other options set the ACS URL, the RelayState, the NameID format, the authentication context, `ForceAuthn` and `IsPassive`.
