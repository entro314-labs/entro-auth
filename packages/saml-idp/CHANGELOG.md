# @entro-auth/saml-idp

## 2.5.0

### Breaking Changes

- f3495e0: `SamlIdpConfigError`, `AssertionExchangeError` and `SpMetadataError` are no longer classes. `e instanceof SamlIdpConfigError` and `new SamlIdpConfigError(...)`, and the same for the other two, stop working: the names are now exported as types only, so an import of one as a value fails when the application is built or started. The errors themselves are unchanged: the same `name` and `message`, and the same `issues` and `code`.
  
  **What to do:** recognize an error with `isSamlIdpConfigError`, `isAssertionExchangeError` or `isSpMetadataError`, and make one with `samlIdpConfigError(issues)`, `assertionExchangeError(code, message)` or `spMetadataError(message)`.
  
  ```ts
  // before
  import { AssertionExchangeError } from "@entro-auth/saml-idp";
  
  if (e instanceof AssertionExchangeError) log(e.code);
  throw new AssertionExchangeError("EXPIRED", "too late");
  
  // after
  import {
  	assertionExchangeError,
  	isAssertionExchangeError,
  } from "@entro-auth/saml-idp";
  
  if (isAssertionExchangeError(e)) log(e.code);
  throw assertionExchangeError("EXPIRED", "too late");
  ```
  
  The new functions also recognize an error thrown by a second copy of the package in the same process, which `instanceof` did not.

### Patch Changes

- aeb1a83: A new command, `saml-idp check-config`, checks the `samlIdp()` options in your auth config without starting a server.
  
  It lists every option the plugin refuses, or its warnings, what the identity provider and each service provider are set to do, and the dates and keys of their certificates. It exits with 1 when an option is refused or a certificate has expired, so it can run in CI before a deployment. It prints no private key and no secret, and does not query the database itself.

- cfc71f8: A new entry, `@entro-auth/saml-idp/tools`, exports the parsers, checks and signature verifier the identity provider applies to messages and metadata, for tools that inspect an identity provider from outside. The `saml-idp` commands of `@entro-auth/cli` are built on it. An application does not need it, and it may change in any release.

- a74d00d: What these plugins signed before a new secret was added to `secrets` keeps working while the earlier secret stays configured: device-bound sessions, which were signed out, passkey challenges, authorization requests waiting at the login or consent page of the OAuth provider and its logout confirmation, and SAML sign-ins waiting for their user. `dash()` still names the person in the sign-out event of such a session.

## 2.4.0

### Patch Changes

- 4cda0b5: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- aa4a8c4: New package that makes the server a SAML 2.0 identity provider. With the `samlIdp()` plugin, your users sign in to Microsoft 365, Google Workspace, Okta, Salesforce, AWS and other SAML service providers with their Entro Auth session, started from the application or from your own launcher. Responses and assertions are signed and can be encrypted per service provider; incoming requests are checked against the SAML schemas and for replay and signature wrapping; Single Logout works in both directions. Service providers are set in code or managed at runtime through an API, and each organization can have its own identity provider with its own signing keys. On Cloudflare Workers it needs the `nodejs_compat` flag.
- f3e86d3: `persistentNameId` and `identifierSecret` are exported, so an application can compute the persistent NameID a service provider receives in SAML assertions and send the same value elsewhere, such as the `userName` or `externalId` it provisions to that service provider. `identifierSecret` accepts `{ context }` with the auth context as well as an endpoint context.
