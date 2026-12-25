# @entro-auth/saml-idp

## 2.4.0

### Patch Changes

- 4bf4d98: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- aa4a8c4: New package that makes the server a SAML 2.0 identity provider. With the `samlIdp()` plugin, your users sign in to Microsoft 365, Google Workspace, Okta, Salesforce, AWS and other SAML service providers with their Entro Auth session, started from the application or from your own launcher. Responses and assertions are signed and can be encrypted per service provider; incoming requests are checked against the SAML schemas and for replay and signature wrapping; Single Logout works in both directions. Service providers are set in code or managed at runtime through an API, and each organization can have its own identity provider with its own signing keys. On Cloudflare Workers it needs the `nodejs_compat` flag.
- f3e86d3: `persistentNameId` and `identifierSecret` are exported, so an application can compute the persistent NameID a service provider receives in SAML assertions and send the same value elsewhere, such as the `userName` or `externalId` it provisions to that service provider. `identifierSecret` accepts `{ context }` with the auth context as well as an endpoint context.
