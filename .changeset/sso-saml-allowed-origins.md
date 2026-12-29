---
"@entro-auth/sso": minor
"@entro-auth/i18n": minor
---

`sso({ saml: { allowedOrigins } })` lists the origins a SAML connection's identity provider may be on. With it set, a connection is refused with `SSO_PROVIDER_ORIGIN_NOT_ALLOWED` when its `entryPoint`, or any sign-on or logout location in its configuration or metadata, is on another origin: at registration, on update and each time the connection is used. An entry may open its host with `*.`, as in `trustedOrigins`: `https://*.okta.com` allows every host under `okta.com`. Without the option nothing changes.

It is for applications that let their customers register connections and want to say where those may point, without adding each identity provider to `trustedOrigins`. The new code is in every language pack.
