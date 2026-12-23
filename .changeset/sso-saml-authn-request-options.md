---
"@entro-auth/sso": minor
---

A SAML provider's sign-in request can now be shaped. `samlConfig.authnRequest` takes `nameIDPolicy: false`, for an identity provider that chooses the NameID format itself and refuses a request that names one; `requestedAuthnContext`, to ask for an authentication context such as an assurance level; and `forceAuthn: true`, to have the identity provider authenticate the person again on every sign-in. `signInSSO` also takes `forceAuthn: true` for a single sign-in.

Without `authnRequest`, the request is what it was. `forceAuthn` on an OpenID Connect provider is refused with `SSO_FORCE_AUTHN_SAML_ONLY`; pass `additionalParams: { prompt: "login" }` there.
