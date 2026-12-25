---
"@entro-auth/sso": minor
"@entro-auth/i18n": minor
---

BREAKING: The SSO plugin no longer calls an identity provider on a private network unless you allow it with the new `allowedPrivateOrigins` option. Listing the provider's origin in `trustedOrigins` used to be enough. The discovery, token, UserInfo, and JWKS endpoints of an OIDC provider are now refused when they are, or resolve to, a loopback, private, link-local, or otherwise non-public address. This is checked when a provider is registered or updated, which answers `discovery_private_host`, and again before each request at sign-in, which answers the new code `SSO_PROVIDER_PRIVATE_ADDRESS` in place of `discovery_private_host`. The callback redirects with the same code. Providers you already store, and those in `defaultSSO`, are checked too. The language packs translate the new code.

**What to do:** if an identity provider really is on your private network, pass its origin: `sso({ allowedPrivateOrigins: ["https://idp.internal.example.com"] })`. A provider that uses discovery must stay in `trustedOrigins` as well. After upgrading, look in the server log for a warning that a provider was refused: it names the provider and the origin to add. An entry applies to every provider, so in a service where customers register their own, list only what any of them may make your server call. In development a loopback origin in `trustedOrigins`, such as `http://localhost:8080`, keeps working. Tests that run with `NODE_ENV=test` against a local identity provider need the option.
