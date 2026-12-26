# Releases

What each release of `entro-auth` and the `@entro-auth/*` packages (until 1.8 `@entro314labs/entro-auth*`) changed, collected from the packages' changelogs by `scripts/release-notes.mjs`. Each package's `CHANGELOG.md` and the root `CHANGELOG.md` have the full history.

## 2.5.0

### Before you upgrade from 2.4

Read **Breaking Changes** below first: each entry there can stop something that works on 2.4. Four things are not in that section and still need a decision or an action from you.

- **An older secret now vouches for cookies.** Adding a new secret to `secrets` or `ENTRO_AUTH_SECRETS` no longer signs everyone out: session cookies and other signed values made under an older secret that is still listed are accepted, and re-issued under the newest. Until now an older entry could only decrypt. If you kept a leaked secret in the list "for decryption only", remove it. In an app with no session store, removing a secret does not revoke a cookie that was already re-issued under the newer one: after a leak such an app must also replace its newest secret, or wait out the session lifetime.
- **List `bearer()` before other plugins.** A request that carries a bearer token for one session and a cookie for another is now handled as the bearer's session. `hooks.before` and plugins listed before `bearer()` still read the cookie's session inside their own hook.
- **Upgrade servers that share verification storage together.** A sign-in waiting at its second step now ends when the password changes, and its challenge is stored in a new form. A server still on 2.4 refuses a challenge issued by a 2.5 server, so during a rolling deploy some people have to sign in again. The same holds for a secret rotation: finish the upgrade before you add a secret.
- **The `saml-idp` commands need `@entro-auth/saml-idp` installed.** The CLI no longer brings that package. Inside a project that has the plugin, `npx @entro-auth/cli@latest saml-idp keygen` works as written. Anywhere else, name both: `npx -p @entro-auth/cli@latest -p @entro-auth/saml-idp@latest entro-auth saml-idp keygen`.

### Breaking Changes

- 5ae73f3: `validate` in `ciba({ authorizationDetailsTypes })` returns the detail to grant, or nothing to refuse it, instead of `true` or `false`. Only what it returns is shown to the user, stored and issued; until now the client's own object was. One that still returns a boolean fails every request with its type with `server_error`, and the server logs what to change. Requests are also refused with `invalid_authorization_details` when `validate` leaves out something the client sent, at any depth, when a detail has a number JSON cannot carry exactly, such as `1e999` or an integer beyond 2^53 - 1, or a field named `__proto__`, `constructor` or `prototype`, and when there are more than 64 details or `validate` makes them longer than 4096 characters once URL-encoded. The details passed to `completeCibaRequest` are held to the same rules. Each of these new refusals is logged with its reason.
  
  **What to do:** return the detail from each `validate`. With zod, that is `schema.safeParse(detail).data` in place of `schema.safeParse(detail).success`. Use `z.strictObject`, also for nested objects: a schema that strips unknown fields now refuses the request.

  Packages: `ciba`

- d403e03: Without a database, an account cookie (`account.storeAccountCookie`) that names another user than the session is refused. `getAccessToken`, `refreshToken` and `accountInfo` answer `ACCOUNT_NOT_FOUND`, `listAccounts` and the provider's sign-out URL leave it out, and the cookie is cleared with a warning in the log that names the provider. It was accepted, because server instances without a database each give the same person an id of their own. A sign-in sets the session and the account together, so the two differ only when they come from different sign-ins, and the tokens could be another person's.
  
  **What to do:** have the person sign in with the provider again when `ACCOUNT_NOT_FOUND` comes back. To keep provider accounts apart from the browser's cookies, use a database.

  Packages: `core`, `entro-auth`

- 3ef4bbc: A request that brings its session as a bearer token no longer gets that session in a cookie. When the session is refreshed, changed (`updateUser`, switching the active organization) given a new token, or replaced by a password change that revokes the other sessions, the response carries it in the `set-auth-token` header only. Before, such a request was handed a cookie as well, and a session signed in without "remember me" got one that lasts 7 days at its first read.
  
  - Whatever starts or switches to another session sets both the cookie and the header, as before: a sign-in, impersonating a user, `multiSession.setActive`.
  - Stopping an impersonation with a bearer token gives the administrator's session back in the header only. It used to replace the session cookie as well.
  - A request that also carries the cookie of the same session has it refreshed, as before.
  - The cookies of another session are left as they are. Signing out ends the bearer token's session and no other; with the multi-session plugin it used to end every session of the browser.
  - A bearer token whose session has ended, or that never was one, does not count beside a session cookie. The request is answered as the cookie's, and signing out ends the cookie's session. It used to be answered as signed out.
  
  Impersonating a user is the one place where a bearer token's session is still written to a cookie on purpose. The signed `admin_session` cookie holds the administrator's session while the impersonation lasts, because it is the only way back to it for `stopImpersonating`.
  
  The account cookie (`account.storeAccountCookie`) is still kept up for such a request, since it holds the provider's tokens and not the session. Beside the cookie of another session it is left as it is, and gets new provider tokens only if it holds the account they were refreshed for.
  
  **What to do:** in a client that sends a bearer token, store the value of `set-auth-token` from every response that has it, not only from the sign-in. If a browser client sent a bearer token once and counted on the cookie from then on, let it sign in with cookies, or send the token with each request. If a server forwards a person's cookies and adds a bearer token of its own, stop forwarding the cookies where it means to act as itself: once its token no longer stands for a live session, the request acts as the person the cookies belong to, where it used to fail.

  Packages: `core`, `entro-auth`, `oauth-provider`

- 895f126: Reading a session with `disableRefresh: true` never sets a cookie. Without a database and with `session.cookieCache.refreshCache` on, which is the default there, such a read still refreshed the cookies when they were due, and any read could clear cookies that were no longer valid, as the device-bound sessions plugin did with a cached copy from before the session was bound, and with the cookie of an offer to bind one.
  
  **What to do:** nothing, unless a client passes `disableRefresh` on every read of a session that is kept in cookies only. Its cookies are then never renewed, and the person is signed out when they expire. Read the session without the flag somewhere that can set cookies, such as a route handler or the auth client in the browser.

  Packages: `dbsc`, `entro-auth`

- 6f8204d: When the session store fails and the server cannot tell whether a bearer token's session is live, the request answers 500. Two kinds of request are affected:
  
  - Signing out with a bearer token, when the session could not be looked up, checked by a plugin or deleted. It answered success while the token went on working.
  - Any request with a bearer token beside the cookie of another session, on every endpoint, when the token's session could not be looked up or checked by a plugin.
  
  No session is ended in the store and no cookie is set, so the request can be sent again as it was. Signing out with a session cookie still clears the browser's cookies and answers success.
  
  **What to do:** in a client that sends a bearer token, retry a request that answers 500. Treat a sign-out as done only when its answer is a success, and keep the token until then.

  Packages: `entro-auth`

- 6ab71ca: The `onPasswordReset` callbacks also run after a password reset that was saved when its second revocation of the sessions failed, for example because the store that keeps them is down. That goes for every plugin's, for your own `emailAndPassword.onPasswordReset` and, for a reset by email code, for marking the address as verified. They were skipped, although the password was changed. The request still answers 500, whatever the callbacks do.
  
  Sessions in secondary storage are removed there after the save by the first revocation too. If only that fails, the callbacks are skipped as before.
  
  **What to do:** if your callback assumes that every session of the user is gone, check that before you rely on it.

  Packages: `entro-auth`

- b536bb8: Signing in with a password, by email, username or phone number, reads the account from the database again once the session exists. If the password was replaced in the meantime, the session is deleted and the sign-in refused like one with a wrong password. Such a sign-in could end in a session that outlasted a password reset.
  
  - If the second read comes from a replica that lags behind, a sign-in with the right password can be refused with 401. If the read fails, the sign-in answers 500.
  - The session of a refused sign-in is made and then deleted, so it goes through your `session.create` and `session.delete` hooks. If a `session.delete.before` hook keeps it, a warning is logged. Its token is given to nobody.
  - If your application upgrades a password's hash as somebody signs in, the password is verified a second time, against the new hash.
  
  **What to do:** read accounts from the primary database when people sign in, or keep the lag of your replicas shorter than a sign-in takes. Expect session hooks to run for a sign-in that is refused.

  Packages: `entro-auth`

- eaa4946: A request that carries the two-factor cookie of a pending sign-in is the second step of that sign-in, whatever session comes with it, by cookie or as a bearer token. The session was used before. With another session of the same person, a right code renewed that session, whose token stopped working, and the sign-in was not completed. With somebody else's, the code was checked against their account: it was refused, counted toward their lockout, and a code to be sent went to them. The other session is now left as it is.
  
  Checking a code while signed in works as before when no sign-in is pending. If a browser gets a session in another way, a sign-in that waited for its second step is given up. A code sent with a challenge that has run out is refused with `INVALID_TWO_FACTOR_COOKIE`, also when a session comes with it, and the refusal clears the cookie.
  
  **What to do:** if your server code calls `auth.api.verifyTOTP`, `verifyTwoFactorOTP`, `verifyBackupCode` or `verifyPasskeySecondFactor` to have the signed-in person prove it is them, pass `requireSession: true`. Without it, the call can complete a sign-in to another account and return that account's user. In a client that checks a code while signed in, send the code again when `INVALID_TWO_FACTOR_COOKIE` comes back.

  Packages: `entro-auth`, `passkey`

- 6c009d8: On the server, the waitlist plugin's `auth.api.acceptInvitation` is now `auth.api.acceptWaitlistInvitation`. The organization plugin has an `acceptInvitation` too, and with both installed only the one listed last was there: the other plugin's invitations could not be accepted, over HTTP either (404).
  
  **What to do:** rename the call where your server code opens a waitlist invitation. `auth.api.acceptInvitation` is the organization plugin's alone. Nothing changes for clients: the path is still `/waitlist/accept-invitation`, and the method `authClient.waitlist.acceptInvitation`.

  Packages: `entro-auth`

- 6ead3b0: Generic OAuth refuses a sign-in when the provider's ID token and its UserInfo response name different subjects (`sub`). This was checked only for a provider whose discovery document has a `jwks_uri`. It now also covers a provider with `authorizationUrl`, `tokenUrl` and `userInfoUrl` set by hand, and a profile with a `sub` returned by your own `getUserInfo`. The person is sent back with `error=unable_to_get_user_info`, and the server log names the provider with the new code `USER_INFO_SUBJECT_MISMATCH`. The language packs translate the new code.
  
  **What to do:** nothing if the two values are the same, as OpenID Connect requires. If a sign-in is now refused, check that `userInfoUrl` belongs to the same provider and application as `tokenUrl`. If your `getUserInfo` puts another identifier in `sub`, return it under another name, such as `account_id`, and read it in `accountSubject`.

  Packages: `entro-auth`, `i18n`

- 564f35c: A plugin's before hook now gets an object with no fields as `ctx.body` on a SCIM User or Group write, where it got `undefined`, and its first read from it logs a warning that names the plugin and the route. In 2.4.0 only `options.hooks.before` was given this stand-in, so a plugin that checked the body of a SCIM write checked nothing and nobody was told. The hooks of the plugin that owns the route are given the request as it is, and a hook's `matcher` still sees `undefined`.
  
  **What to do:** a plugin of yours whose before hook tests `ctx.body === undefined` or `!ctx.body` on SCIM routes now finds an empty object there. Do not look for the body in a before hook on those routes: use the SCIM plugin's callbacks or an after hook.

  Packages: `entro-auth`, `scim`

- 4f5b148: The SSO plugin no longer calls an identity provider on a private network unless you allow it with the new `allowedPrivateOrigins` option. Listing the provider's origin in `trustedOrigins` used to be enough. The discovery, token, UserInfo, and JWKS endpoints of an OIDC provider are now refused when they are, or resolve to, a loopback, private, link-local, or otherwise non-public address. This is checked when a provider is registered or updated, which answers `discovery_private_host`, and again before each request at sign-in, which answers the new code `SSO_PROVIDER_PRIVATE_ADDRESS` in place of `discovery_private_host`. The callback redirects with the same code. Providers you already store, and those in `defaultSSO`, are checked too. The language packs translate the new code.
  
  **What to do:** if an identity provider really is on your private network, pass its origin: `sso({ allowedPrivateOrigins: ["https://idp.internal.example.com"] })`. A provider that uses discovery must stay in `trustedOrigins` as well. After upgrading, look in the server log for a warning that a provider was refused: it names the provider and the origin to add. An entry applies to every provider, so in a service where customers register their own, list only what any of them may make your server call. In development a loopback origin in `trustedOrigins`, such as `http://localhost:8080`, keeps working. Tests that run with `NODE_ENV=test` against a local identity provider need the option.

  Packages: `i18n`, `sso`

- 7318061: `oauthTokenExchange({ idJag })` binds an ID-JAG to the client's DPoP key when the request carries a DPoP proof. The proof was ignored before. The ID-JAG now has the key's thumbprint in `cnf.jkt`, so the target authorization server accepts it only with a DPoP proof of the same key, and refuses it if it does not support bound ID-JAGs. A request whose proof is invalid or was already used is refused with `invalid_dpop_proof`, and the server logs why. `allowIssuance` receives the key as `confirmation`. Requests without a `DPoP` header get the same ID-JAG as before.
  
  **What to do:** nothing, if your clients send no `DPoP` header when they request an ID-JAG. If they do, which includes every client that uses `createDpopFetch` for it or exchanges a DPoP-bound refresh token, present the ID-JAG with a proof of the same key. A target that runs `oauthIdentityAssertionGrant()` from this release takes it with the grant the client already uses. Another target may need the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`, with the client registered for it. If the target does not support bound ID-JAGs, exchange an ID token without a `DPoP` header.

  Packages: `oauth-provider`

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

  Packages: `saml-idp`

### Minor Changes

- aeb1a83: A new command, `saml-idp check-config`, checks the `samlIdp()` options in your auth config without starting a server.
  
  It lists every option the plugin refuses, or its warnings, what the identity provider and each service provider are set to do, and the dates and keys of their certificates. It exits with 1 when an option is refused or a certificate has expired, so it can run in CI before a deployment. It prints no private key and no secret, and does not query the database itself.

  Packages: `cli`, `saml-idp`

- 5c5aa6c: New commands for a SAML identity provider built with `@entro-auth/saml-idp`, under `npx @entro-auth/cli@latest saml-idp`:
  
  - `decode` explains a captured SAMLRequest or SAMLResponse, from a URL, a form body, base64 or XML, and checks its signatures, dates and addressees as its receiver would. It decrypts an encrypted assertion when given the service provider's key.
  - `inspect` reads an identity provider's metadata as a service provider does, and checks its schema, its URLs, its signature and the dates and keys of its certificates.
  - `keygen` makes an RSA signing key and a self-signed certificate. The key goes to a file only its owner can read, or to standard output when asked with `--print-key`.
  - `sp-from-metadata` prints an entry of the plugin's `serviceProviders` from a service provider's metadata, given as an https URL or a file.
  - `smoke` sends a running identity provider about 20 requests, most of which it must refuse, and checks that it does. Nobody is signed in by it.
  
  Commands that contact a server refuse private and local addresses unless given `--allow-private`, and never follow a redirect. All but `sp-from-metadata`, whose output is JSON already, take `--json`. Each exits with 1 when a check failed and 2 when it could not run.

  Packages: `cli`

- 1f07e18: The `saml-idp` commands use the `@entro-auth/saml-idp` package of your project, so installing the CLI does not install it.
  
  It is an optional peer dependency. `npx @entro-auth/cli@latest saml-idp` finds the package in the project it runs in. Outside a project, fetch both: `npx -p @entro-auth/cli@latest -p @entro-auth/saml-idp@latest entro-auth saml-idp`. When the package is missing, or is not the version the CLI needs, a command says what to install and exits with 2.

  Packages: `cli`

- aeb1a83: A new command, `saml-idp request`, makes a sign-in request of a service provider, to try a SAML identity provider by hand.
  
  It prints a URL to open in a browser or, with `--binding post`, an HTML page whose button sends the request. The command itself only fetches the identity provider's metadata. `--sign-key` signs the request with the service provider's private key. Other options set the ACS URL, the RelayState, the NameID format, the authentication context, `ForceAuthn` and `IsPassive`.

  Packages: `cli`

- 6984e0d: Add `requireSession` to the endpoints that check a second step: `verifyTOTP`, `verifyTwoFactorOTP`, `sendTwoFactorOTP`, `verifyBackupCode`, `verifyPasskeySecondFactor` and the passkey options. With it, the code is checked for the signed-in account only. A pending sign-in in the same request is ignored, and a request without a session is refused. Use it wherever your server code asks the signed-in person to prove it is them.

  Packages: `entro-auth`, `passkey`

- 57359ca: `oauthIdentityAssertionGrant()` can accept ID-JAGs with `authorization_details` (RFC 9396), which it refused before. Declare the types your APIs understand with `authorizationDetailsTypes`, each with a `validate` function that returns the detail to grant. The access token and the token response carry the granted details, and discovery lists the types. An ID-JAG with an undeclared type, a refused detail, or a location outside its resources fails with `invalid_grant`, however trusted its issuer is. A location under a nested resource is held to that resource, never to its parent. When two registered resources differ only by a trailing slash, letter case or a query, a location that could belong to either is refused, and the server logs a warning that names both. `validate` follows the same rules as when issuing: it may add to a detail, but nothing the ID-JAG carries may be missing from its result. With types declared, an `authorization_details` parameter on the request itself is refused with `invalid_authorization_details`, because it cannot narrow the grant; a server without declared types ignores it, as every server did until now. Nothing changes until you declare types. An extension with a grant of its own that issues details can list their types in `authorizationDetailsTypes` too, so that clients can register them.

  Packages: `oauth-provider`

- 719902f: A client can now ask for an ID-JAG with `authorization_details` (RFC 9396), structured permissions beyond scopes. Declare the types you accept for each target with `authorizationDetailsTypes` on an entry of `oauthTokenExchange({ idJag: { audiences } })`, each with a `validate` function that returns the detail to grant. The granted details are in the ID-JAG and in the response, and `allowIssuance` receives them. An undeclared type, a refused detail, a `validate` result that leaves out something the client sent, or a location outside the target's `resources` fails the whole request with `invalid_authorization_details`. A location belongs to the most specific resource it is under, so list nested resources too. `validate` may add fields and list entries and change a field's plain value, but nothing the client sent may be missing from its result; the order and repetition of plain values in a list do not matter, and objects in a list are matched by position. A start-up warning names two `resources` that differ only by a trailing slash, letter case or a query, because a location that could belong to either is refused. Without declared types, the parameter is refused as before.

  Packages: `oauth-provider`

- 4db7a56: `oauthIdentityAssertionGrant()` can accept ID-JAGs bound to a client certificate (`cnf` with `x5t#S256`, RFC 8705), which it refused before. Set `getClientCertificateThumbprint` to tell the server which certificate the client presented over mutual TLS, for example from a header your proxy sets. A client whose authentication strategy already proves a certificate needs no option. A thumbprint that is not base64url SHA-256, from either, is logged and answers `server_error`. The access token is bound to the same certificate. Nothing is trusted by default: without a known certificate, or with another one, the request still fails with `invalid_grant`.

  Packages: `oauth-provider`

- 0a06f57: `oauthTokenExchange({ idJag })` can bind an ID-JAG to the certificate a client presented over mutual TLS. Set `bindClientCertificate` on an audience that accepts such ID-JAGs, and `idJag.getClientCertificateThumbprint` to tell the server which certificate the client presented. The ID-JAG then carries `cnf` with `x5t#S256`. A request with a DPoP proof is bound to the proof's key instead. A thumbprint that is not base64url SHA-256, such as a hex one from the option or from a client's authentication strategy, is logged and answers `server_error`. It is off by default, so ID-JAGs do not change until you turn it on.

  Packages: `oauth-provider`

- 86b6b8f: `oauthIdentityAssertionGrant()` now accepts ID-JAGs an identity provider bound to a client's DPoP key (`cnf.jkt`), which it refused before. The client presents one with the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`, exported as `JWT_DPOP_GRANT_TYPE`, and a DPoP proof of that key, and the access token is bound to the same key. The JWT bearer grant takes one too, with the same proof, so clients that send it that way work as well; the draft would have it refused there. Without the proof, or with another key's, the request fails with `invalid_grant`, the server logs why, and the ID-JAG can be presented again. A client can use only the grants it is registered for, and discovery now lists the new one. ID-JAGs without `cnf` work as before.

  Packages: `oauth-provider`

- f1e1e6b: Public clients, such as desktop apps, can redeem DPoP-bound ID-JAGs without client authentication when you allow it. Set `publicClients: "dpop-bound"` on an entry of `oauthIdentityAssertionGrant({ trustedIssuers })`, and register the client with `token_endpoint_auth_method: "none"` for the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`. The proof of the ID-JAG's key then takes the place of a secret, and the client still gets only what it is registered for. It is off by default. A request without credentials for any other issuer's ID-JAG always answers the same `invalid_client`, so it does not reveal which issuers you trust. Confidential clients, and every request with the JWT bearer grant, must still authenticate.

  Packages: `oauth-provider`

- 168e1e5: You can now choose how many members a SCIM Group may hold. Set `groups.maxMembers` in `scim()` when your directory has Groups of more than 1,000 members, which stays the default. To let one PATCH add more than 4,000 members, raise `patch.maxTargets` as well. When a Group is refused for its size, the server log now names the option to raise.

  Packages: `scim`

### Patch Changes

- @entro-auth/agent@2.5.0

  Packages: `agent-cli`

- a2e8bfc: A bearer token that the session cookie could not hold, with a part too many or a signature without its padding, no longer hides the session cookie sent beside it. Such a request was refused, and a sign-out answered success without ending any session.

  Packages: `call`, `entro-auth`

- @entro-auth/fetch@2.5.0

  Packages: `call`, `expo`

- 642de57: The generated Drizzle schema no longer imports `uniqueIndex` when no table uses it. This happened when a plugin's field was both `unique` and `index`, which is written as a unique column, and it failed linters and TypeScript projects that refuse unused imports.

  Packages: `cli`, `drizzle-adapter`

- fadae24: The published types of `@entro-auth/cloudflare` no longer carry a copy of the main package's types. One name in that copy pointed nowhere, so the context that `cloudflare()` receives in `init` was untyped for an application that checks library files.

  Packages: `cloudflare`

- 0fb87a8: A request with a bearer token and the cookie of another session is now handled as the bearer token's throughout. When a plugin's before hook read the session first, it got the cookie's, and the endpoint went on with that one: `updateUser`, for example, changed the cookie's user. Hooks of plugins listed after `bearer()` now read the token's session, and the endpoint always does.
  
  A hook that runs earlier still reads the cookie's session: `hooks.before` in your options, and the hooks of plugins listed before `bearer()`. List `bearer()` first if other plugins read the session in a before hook.

  Packages: `core`, `entro-auth`

- 04f8874: Adding a new secret to `secrets` (or `ENTRO_AUTH_SECRETS`) no longer signs everyone out. The session cookie, the marker of a session that is not to be remembered and the cookie cache are accepted when any configured secret signed them, and are signed again with the newest one the next time the session is read, for no longer than they had left. Where a database or secondary storage keeps the sessions, it has to confirm the session first. An app without a database keeps the provider's account too, and a bearer client gets its new token in `set-auth-token`. Signing out ends such a session as well. A secret you remove stops being accepted, and an app with a single `secret` works as before.
  
  **An earlier secret now vouches for cookies.** It used to decrypt only. This holds for as long as it is configured, in `secrets` or as `secret`, `ENTRO_AUTH_SECRET` or `AUTH_SECRET` beside it, so a secret that has leaked has to be removed, not kept for decryption. One shorter than 32 characters is named in a warning at startup.
  
  **After a leak, a stateless app has more to do.** Without a database or secondary storage, removing a secret does not revoke a cookie that was already signed again with the newer one. Also replace the newest secret, or wait out the session lifetime (`session.expiresIn`).
  
  Plugins and hooks can read their own signed cookies the same way, with `getSignedCookie(ctx, name)` from `entro-auth/cookies`.

  Packages: `core`, `entro-auth`

- a926acb: A session used through a bearer token is no longer offered to the browser for binding when the request that carried the token renews it, such as a password change that revokes the other sessions. The browser could bind it, after which the client that held the token was refused, and a browser signed in as somebody else was given its cached session.

  Packages: `dbsc`

- a74d00d: What these plugins signed before a new secret was added to `secrets` keeps working while the earlier secret stays configured: device-bound sessions, which were signed out, passkey challenges, authorization requests waiting at the login or consent page of the OAuth provider and its logout confirmation, and SAML sign-ins waiting for their user. `dash()` still names the person in the sign-out event of such a session.

  Packages: `dbsc`, `infra`, `oauth-provider`, `passkey`, `saml-idp`

- bfb2d3d: The account cookie (`account.storeAccountCookie`), which holds a provider's tokens, no longer outlives its session: each time it is written, it ends with the session at the latest, also with one that a `session.create.before` hook made shorter.

  Packages: `entro-auth`, `sso`

- c109be5: A verification value that is used up is handed back with its creation and update times as dates when verification values are kept in secondary storage alone and the storage client parses the JSON itself. They came back as text, so a comparison with a date, such as the one that ties a reset link to the password it was issued for, could not be made.

  Packages: `entro-auth`

- 04f8874: Refreshing the cookie cache (`session.cookieCache.refreshCache`) of a session signed in with `rememberMe: false` no longer turns the cache into a cookie that outlives the browser session.

  Packages: `entro-auth`

- ebf826a: The "Endpoint path conflicts detected!" error is logged only for routes your server answers. It was also logged for a server-only endpoint, which has no route, and for an endpoint that a later plugin replaces under the same key, which is how one plugin overrides another. The message now names only the plugins whose HTTP methods clash, not every plugin that uses the path.

  Packages: `entro-auth`

- 04f8874: `getCookieCache` accepts a `secrets` option and reads `ENTRO_AUTH_SECRETS`. With only `ENTRO_AUTH_SECRETS` set it threw an error, and with `ENTRO_AUTH_SECRET` beside it, it rejected every cache. Like `entroAuth()`, it also falls back to `AUTH_SECRET`. It trusts a cache made with any secret it is given, so remove a secret that has leaked from the list.

  Packages: `entro-auth`

- a74d00d: A request that carries an authorization request and only has its session refreshed on the way is no longer taken for a sign-in. Declining on the consent page always tells the client, where the page was shown again, and an endpoint such as `/link-social` gives its own answer.

  Packages: `entro-auth`, `oauth-provider`

- b7470a3: An OAuth sign-in that waits in the browser is no longer used up by something else the signed-in person does. After a sign-in with a provider was called off, or held to a second step, the next `updateUser`, `changePassword` or `organization.setActive` in that browser answered with the consent page's address instead of its own result. The waiting request now stays until somebody signs in. A request that carries `oauth_query` itself continues the authorization as before.

  Packages: `entro-auth`, `oauth-provider`

- 8b04705: A password reset, and a password change that revokes the other sessions, revoke them a second time once the new password is saved. A session made with the old password between the first revocation and the save stayed.
  
  Not covered, with sessions in secondary storage: a session that a simultaneous sign-in dropped from the user's list there. A password change does not find it the second time, and a reset misses it only if it was made in the very millisecond of the second revocation.
  
  A `session.delete.before` hook that keeps a session by returning `false` is asked about it twice in such a request, once for each revocation.

  Packages: `entro-auth`

- e0cad51: `@types/react` is declared as an optional peer dependency. `entro-auth/react` uses React's types, and with a strict package layout (pnpm with `hoist: false` or its global virtual store, Yarn PnP) TypeScript could not find them, although your app had them installed. An app without React gets no warning when it installs the package.

  Packages: `entro-auth`

- efdfdd1: Values signed before a new secret was added to `secrets` keep working while the earlier secret stays configured: email verification and password reset links, the state of a provider sign-in, bearer tokens, two-factor sign-ins waiting for their second step and trusted devices, multi-session's device sessions, admin impersonation, OAuth popup sign-ins, waitlist invitations and the proof of a phone number sign-in. Account events name who acted, and the organization and email OTP plugins keep a session that is not to be remembered that way, with a session cookie from before the change too.

  Packages: `entro-auth`

- 33e1bd5: A new password ends the sign-ins that wait for their second step. Somebody who knew the old password and had got that far could still complete the sign-in, for as long as the challenge lasted, after a password reset, a password change or an administrator setting a new password. They are refused as well while two-factor is off.
  
  A challenge that has ended is cleared from the browser with the refusal. It is also cleared by a sign-in that your server makes without the request's headers, so the next person in the same browser is not asked for the earlier one's code.

  Packages: `entro-auth`

- 24ea789: Turning two-factor off forgets the browser as a trusted device only for the person who turned it off. If somebody else had trusted the same browser, that person lost it too and had to enter a second step at the next sign-in.

  Packages: `entro-auth`

- 126d743: When the server fails after a right second step and before the session is made and the password looked at a last time, such as a database write that did not go through, the sign-in can be tried again with another code or the passkey. It had to be started over with the password.
  
  A failure after that, such as a trusted device that could not be stored, cannot be tried again, and leaves the session. A sign-in also has to be started over when a `session.create.before` hook returns `false`, or when it or a `session.create.after` hook answers with a 4xx error.

  Packages: `entro-auth`, `passkey`

- 564f35c: The warning for a `hooks.before` that reads the body of a SCIM write no longer says to move the check to a plugin registered after `scim()`. That advice, also given in the 2.4.0 notes and the SCIM reference, was wrong: the body is read after every before hook has run, so a plugin's before hook sees no body either, wherever the plugin is listed. The warning, the notes and the reference (in English, Greek and Polish) now say what works: refuse or shape a write in the SCIM plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or read the body in an after hook.

  Packages: `entro-auth`, `scim`

- 9362e6d: A crafted `Origin` header, host or path can no longer make a wildcard check slow. Patterns in `trustedOrigins`, `baseURL.allowedHosts`, rate-limit `customRules` and CAPTCHA `endpoints` were turned into regular expressions that backtrack, and two short crafted inputs ran for more than 30 seconds each, so one request could keep the server busy. They now match in time proportional to the length of the input. What a pattern matches has not changed.

  Packages: `entro-auth`

- cd68bc1: The `user.signed_out` event names the user and session that were signed out when a request carries both a bearer token and the cookie of another session. It named the cookie's.

  Packages: `infra`

- 3ddd6a5: The sign-up and post-login gates see the person who just signed in when the sign-in request carried a bearer token of another session. The headers they were given still had that token, so a gate that read the session from them decided for the wrong person.

  Packages: `oauth-provider`

- 66e7945: `issueAuthorizationCode` gives the sign-up and post-login gates, `beforeAuthorization` and `authenticationContext.resolve` headers of the session the code is issued for. They were given the request's own, which name another session, or none, when your endpoint has just signed the person in.

  Packages: `oauth-provider`

- a74d00d: `verifyOAuthQueryParams` also takes the `secretConfig` of `await auth.$context`, so a consent page of your own accepts a query signed with any configured secret. A single secret works as before.

  Packages: `oauth-provider`

- 66e7945: An authorization request that waits in the browser for a second sign-in step is left there by requests with a bearer token. `updateUser`, for example, went on with it as the token's user and answered with its redirect.

  Packages: `oauth-provider`

- cfc71f8: A new entry, `@entro-auth/saml-idp/tools`, exports the parsers, checks and signature verifier the identity provider applies to messages and metadata, for tools that inspect an identity provider from outside. The `saml-idp` commands of `@entro-auth/cli` are built on it. An application does not need it, and it may change in any release.

  Packages: `saml-idp`

- e428094: Previewing a decommission now works on Cloudflare D1 for a target with 50 accounts or more. The preview counts which accounts another target at the same application still uses, and asked for 50 at a time in a query with 101 bound parameters. D1 allows 100, so the preview failed there with "too many SQL variables". Other databases were not affected.

  Packages: `scim-provisioning`

- 5f735dc: Signing out with a bearer token no longer removes the SAML single-logout record of another session whose cookie came with the request. That session stayed signed in, but the identity provider's logout could no longer end it.

  Packages: `sso`

## 2.4.0

### Before you upgrade from 2.3

Read **Breaking Changes** below before you upgrade: each entry there can stop something that works on 2.3. Two of them are the most likely to:

- **Set a base URL in production.** Without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, and with `NODE_ENV=production`, password reset, email verification, account deletion and magic link emails now answer a server error, and a sign-up that would send a verification email is refused. The link's host was whatever the request named, so a forged `Host` header sent the token to someone else's site. The server says so in its log when it starts.
- **SCIM: no before hook sees the request body.** User and Group writes check the bearer token before the body is read, which is after every before hook has run: neither `options.hooks.before` nor a plugin's before hook can see it. A hook that inspects the body there sees nothing and may let the request through without any error. Refuse or shape a write in the plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or read the body in an after hook. In `options.hooks.before` the body reads as an object with no fields, and the server logs a warning the first time your hook reads from it. _Corrected on 2026-12-25: these notes first said the check could move to a plugin registered after `scim()`. It cannot; such a plugin sees no body either, and in 2.4.0 it gets `undefined` with no warning. The warning's own text in 2.4.0 repeats that advice and is fixed in 2.5.0._

### Breaking Changes

- 07bd70c: With `enableSessionForAPIKeys` on, a request authenticated by an API key no longer gets session cookies. Routes that write the request's session back, such as `/update-user` and e-mail verification, answered such a request with a session cookie whose token is the API key itself, and with a cookie cache that kept working after the key was revoked. The session an API key stands for is now marked as one without a row in the session store, and no cookie is written for it.

  Packages: `api-key`, `entro-auth`

- ff94a14: A client can no longer register itself for a grant an extension adds, unless that extension allows it. Dynamic client registration (`/oauth2/register`), client ID metadata documents, and the owner's `createOAuthClient` and `updateOAuthClient` now refuse such a grant with `invalid_client_metadata`; `adminCreateOAuthClient` and `adminUpdateOAuthClient` still give it. This matters most for token exchange, with which a client asks for tokens on behalf of someone else, and which also issues identity assertion grants: where registration is open, any client could claim it.
  
  **What to do:** if clients of yours registered themselves for token exchange or the identity assertion grant, create or update them as an administrator. Clients that already hold a grant keep it. The device code and CIBA grants stay open to self-registration.
  
  For your own extension, an entry of `grants` may now be `{ handler, allowDynamicClientRegistration: true }` in place of the handler alone, to let clients register for it themselves.

  Packages: `ciba`, `oauth-provider`

- eae2809: In production, a link that carries a credential is no longer sent on a base URL that was only inferred from the request. Without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, the base URL is whatever host the request names, and whoever sends the request chooses it: a password reset requested with a forged `Host` header was emailed with a link to that host, which then received the token.
  
  **What to do:** set `baseURL` (or `ENTRO_AUTH_URL`), or `baseURL.allowedHosts` for an app served on several hosts. Until then, with `NODE_ENV=production`, these answer with a server error and the message "Configure baseURL or allowedHosts to send credential links in production": password reset requests, email verification (on sign-up, on sign-in, when asked for, and when changing an email), account deletion confirmation and magic links. A sign-up that would send a verification email is refused before the user is created. Loopback hosts such as `localhost` keep working, and so does everything outside production.

  Packages: `core`, `entro-auth`

- dab9749: Password reset tokens are now stored as a hash. The token in the reset email no longer appears in the verification table or in secondary storage, so reading that data does not give anyone a working reset link. The emailed link, the `token` your `sendResetPassword` receives and the reset endpoints are unchanged.
  
  A link sent before the upgrade keeps working until it expires. Upgrade every server that shares the verification storage together: a server on an earlier version cannot redeem a token issued by this one. If your own code looks reset tokens up by `reset-password:<token>`, use `findResetPasswordVerification` from `@entro-auth/core/utils/reset-password-token`, as the infrastructure plugin now does.

  Packages: `core`, `entro-auth`, `infra`

- 61d669e: `POST /organization/leave` now runs the `beforeRemoveMember` and `afterRemoveMember` hooks. Leaving deletes the membership but skipped both, so a rule in `beforeRemoveMember` that refuses a removal could be got around by leaving, and work done in `afterRemoveMember`, such as freeing a seat, did not happen for someone who left.
  
  A `beforeRemoveMember` that throws now refuses the leave and keeps the membership.

  Packages: `entro-auth`

- 5756e2b: A provider sign-in whose account identifier is a number outside JavaScript's safe integer range is now refused with `OAUTH_ACCOUNT_SUBJECT_INVALID`, and the log says what to do. Such a number has already lost digits when the provider's JSON was parsed, so two accounts at the provider could arrive with one identifier, and the second person to sign in would be let into the first one's account.
  
  A provider with identifiers that large has to hand them over as strings: set `accountSubject` to return the string form. An identifier that is neither a string nor a number is refused as well.

  Packages: `entro-auth`

- 5756e2b: Refreshed provider tokens are now refused when the ID token that comes with them names someone other than the stored one does: another `sub` or `iss`, or another Entra ID `oid` or `tid`. `getAccessToken` then answers `FAILED_TO_GET_ACCESS_TOKEN` and `refreshToken` answers `FAILED_TO_REFRESH_ACCESS_TOKEN`, and the stored tokens are left as they were. A provider that answered a refresh with another person's tokens had them stored on the account and returned to its owner.

  Packages: `entro-auth`

- 663e73e: `addMember` in the organization plugin holds the member limit and its hook more tightly. The limit is counted again after the member is written, so two requests for the last place can no longer both get it; the one that takes the organization over the limit is removed and refused. What `beforeAddMember` returns can no longer change which organization or user the member belongs to, a role it returns is normalized, the hook is not handed `teamId`, and required additional fields may come from the hook where the request leaves them out; a member that still lacks one is refused with `VALIDATION_ERROR`.
  
  A role list is stored without repeats: `"admin, member, admin"` is stored as `"admin,member"`. A required additional field that has a `defaultValue` may be left out of a request.

  Packages: `entro-auth`

- d59089c: An organization permission check now has limits, and refuses a request over them before it reads the organization's dynamic roles: 64 distinct roles for a member, 64 resources and 256 distinct actions in one check. A check over a limit answers `400` with `TOO_MANY_MEMBER_ROLES` or `PERMISSION_CHECK_LIMIT_EXCEEDED`, and `checkRolePermission` returns `false`. A signed-in member could send a check with a list of any length, which the server walked for every role.
  
  A resource or role named like a property of `Object.prototype`, such as `constructor`, is an unknown resource and no longer an error, and `/organization/has-permission` accepts the older `permission` key beside `permissions`. The three new codes are in every language pack.

  Packages: `entro-auth`, `i18n`

- 5756e2b: A secret version in `secrets` or `ENTRO_AUTH_SECRETS` has to be written as a plain non-negative integer. `1x:secret` was read as version 1, and a version past JavaScript's safe integer range was accepted; both are refused at startup now, and a stored value whose envelope carries such a version is not taken for ciphertext.

  Packages: `entro-auth`

- eb08293: An ID-JAG request that names this server's own issuer as the `audience` is now refused with `invalid_target`, even where `idJag.audiences` lists it, and the misconfiguration is logged. An assertion a server makes out to itself could be handed back to it as if a trusted issuer had made it.

  Packages: `oauth-provider`

- 312b8c9: A `private_key_jwt` assertion must now carry both `sub` and `iss`, as the same non-empty string of at most 255 characters, matching any `client_id` sent with it. They are checked before the database or client discovery is asked, so an unverified token can no longer send an arbitrary value there; an assertion with only one of the two claims was accepted before and is now refused with `400 invalid_client`, as RFC 7523 requires both.
  
  An extension's client-authentication strategy is held to the same rule: it must return a non-empty `clientId` that matches a `client_id` in the body.

  Packages: `oauth-provider`

- 312b8c9: A client's key set is now limited to 100 keys and 64 KiB of UTF-8 JSON, whether it is given inline as `jwks` or fetched from `jwks_uri`: at registration, on update, on key rotation and when an assertion is checked. A stored `jwks` that is not valid JSON, or is over a limit, now answers `400 invalid_client` where it answered a 500.
  
  A client whose stored inline `jwks` is over 100 keys or 64 KiB can no longer authenticate until its key set is replaced.

  Packages: `oauth-provider`

- 901fd1d: SCIM User and Group endpoints now check the bearer credential and its scope before they look at the media type or read the request body, and requests have size limits. A request without a valid token could make the server read, parse and normalize a body of any size.
  
  The limits, for each PATCH request: 1 MiB, 2,000 operations, 4,000 targets, and 1,024 UTF-16 code units for a path or a pathless attribute name. A body over the size answers with a SCIM `413`, also for a streamed request through `toNodeHandler`; an operation, target or path over its limit answers `400`. HTTP POST and PUT bodies are held to the larger of `patch.maxDocumentBytes` and 1 MiB. Paths and multi-valued attributes are processed in linear time, and a PATCH's changes and a Group's member ownership are checked before locks are taken.
  
  **What to do:**
  
  - If your directory sends larger batches, raise `patch.maxDocumentBytes`, `patch.maxOperations`, `patch.maxTargets` or `patch.maxPathLength`, the new `patch` option of `scim()`.
  - For HTTP User and Group writes, every before hook now runs before the body is read, so none can see it: `ctx.body` is `undefined` in a plugin's before hook, and in `options.hooks.before` it is an object with no fields, whose first read logs a warning. A check on the parsed body goes in the plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or in an after hook. Direct `auth.api` calls still pass the body they were given. _Corrected on 2026-12-25: this entry first said a plugin registered after `scim()` sees the parsed body. It does not._

  Packages: `scim`

- 901fd1d: SCIM `GET` query parameters are bounded and checked before the database is read: `filter` up to 4,096 characters and 10 equality expressions, `startIndex` up to 100,000, and `attributes` or `excludedAttributes` up to 128 paths of 256 characters each, 8,192 characters in all. A request over a bound answers `400` in the SCIM error format. A connection with more than 100,000 resources uses filtered queries to reach the rest.

  Packages: `scim`

- 3a589b7: The SAML `saml.algorithms` policy now covers the XML signatures of an HTTP-POST response, including those of an assertion that arrives encrypted. `onDeprecated`, `allowedSignatureAlgorithms` and `allowedDigestAlgorithms` were only held against a `SigAlg` parameter, which a POST response does not carry, so a response signed with RSA-SHA1 or digested with SHA-1 was accepted whatever the policy said.
  
  The default `onDeprecated: "warn"` still accepts RSA-SHA1 and SHA-1 with a warning: a response is refused only where you set `onDeprecated: "reject"` or an allow-list, and with no allow-list a signature or digest algorithm the plugin does not know is refused. An allow-list may hold short names such as `rsa-sha256`. RSA-PSS with SHA-256 (`SignatureAlgorithm.RSA_SHA256_MGF1`) is now among the accepted signature algorithms.

  Packages: `sso`

- 663e73e: A person who signs in through an organization's identity provider is now added to the organization the way the organization plugin adds any member. The automatic assignment wrote the member row itself, so it went past `membershipLimit`, ran neither `beforeAddMember` nor `afterAddMember`, and left the member's additional fields empty.
  
  When the organization is full, or a hook refuses the member, the person is still signed in, without the membership, and a warning is logged. A role from `organizationProvisioning.getRole` is trimmed and its repeats dropped, as for any member.

  Packages: `sso`

### Minor Changes

- ef7933e: The new `session.absoluteExpiresIn` ends a session a fixed number of seconds after it was made, however active it is. `expiresIn` and `updateAge` still decide when an idle session ends, but a refresh no longer extends a session, or its cookie, past the absolute limit. The option is off by default.
  
  A session that exists when you turn it on is no longer refreshed and ends at its stored expiry.

  Packages: `core`, `entro-auth`

- 6f5cda2: `sentinel()` checks Google One Tap, single sign-on (OpenID Connect and SAML, from `@entro-auth/sso`) and wallet sign-ins. They are checked like the other provider sign-ins: before the user is created or before the session is created, with the provider's address. A wallet has no address, so its check carries the one the request gave, or none. A blocked single sign-on redirects to the sign-in's `errorCallbackURL` or `callbackURL` with `error=SENTINEL_BLOCKED`; a blocked One Tap or wallet sign-in answers `403`.

  Packages: `infra`

- 1d2f934: SCIM collection filters accept `or` between equality expressions, as well as `and`: `userName eq "a@example.com" or emails.value eq "b@example.com"`. Some directories look a person up that way and were answered `invalidFilter`. One filter uses `and` or `or`, not both, and parentheses are still refused.

  Packages: `scim`

- c0e6ba9: SCIM Users and Groups now answer `POST /.search` (RFC 7644 §3.4.3): the same query as a GET list, with its parameters in a JSON `SearchRequest` body. A directory that searches this way, to keep long filters out of the URL, was answered `404`. A search is a read: it needs the bearer token's `scim.users.read` or `scim.groups.read` scope, and `POST` to `/.search` grants nothing a GET does not. `sortBy` and `sortOrder` are accepted and ignored, as on a GET list.

  Packages: `scim`

- 9b28931: A SAML provider's sign-in request can now be shaped. `samlConfig.authnRequest` takes `nameIDPolicy: false`, for an identity provider that chooses the NameID format itself and refuses a request that names one; `requestedAuthnContext`, to ask for an authentication context such as an assurance level; and `forceAuthn: true`, to have the identity provider authenticate the person again on every sign-in. `signInSSO` also takes `forceAuthn: true` for a single sign-in.
  
  Without `authnRequest`, the request is what it was. `forceAuthn` on an OpenID Connect provider is refused with `SSO_FORCE_AUTHN_SAML_ONLY`; pass `additionalParams: { prompt: "login" }` there.

  Packages: `sso`

- 97b4752: An OpenID Connect provider's client secret can now be encrypted at rest. Set the new `storeClientSecret` option to `"encrypted"` to use a key derived from your Entro Auth secret, or pass `encrypt` and `decrypt` functions to use your own key management. The secret was always stored as given, inside the `oidcConfig` column, so a copy of the database held every customer's identity provider secret.
  
  Secrets already stored keep working, and updating a provider's OIDC configuration stores its secret the way the option is set. The new server-only `auth.api.migrateSSOClientSecrets` stores the existing ones again without touching each provider: it works through the providers a page at a time and reports those it could not migrate. The default stays `"plain"`. `provisionUser` and `organizationProvisioning.getRole` receive providers as before.

  Packages: `sso`

### Patch Changes

- 4cda0b5: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.

  Packages: `agent-auth`, `core`, `entro-auth`, `saml-idp`, `scim-provisioning`

- @entro-auth/agent@2.4.0

  Packages: `agent-cli`

- 07bd70c: The session of an API key without an expiry now ends after `session.expiresIn` seconds. The value was read as milliseconds, so with the default of seven days `expiresAt` was about ten minutes ahead.

  Packages: `api-key`

- @entro-auth/fetch@2.4.0

  Packages: `call`, `expo`

- 0db394a: `adapter.delete` with an empty `where` now deletes nothing, as `adapter.update` already updated nothing. On the Kysely and Drizzle adapters it deleted every row of the table. Use `deleteMany` to delete in bulk on purpose. The shared adapter suite checks this.

  Packages: `core`, `test-utils`

- 0bac709: A DPoP-bound access token stays bound when the introspection endpoint is asked about it. `verifyAccessTokenRequest` with both a key set and `remoteVerify` replaced the payload it had verified with the introspection answer, and an answer without `cnf` turned the token into a plain bearer token: whoever held it could use it without the key. The verified `cnf.jkt` is now kept, and an answer that names another key is refused.
  
  The new `dpop.required` option refuses an access token that is not DPoP-bound. `requireMcpAuth` turns it on by itself for a resource whose entry in `oauthProvider({ resources })` or `mcp({ resources })` sets `dpopBoundAccessTokensRequired: true`, so an unbound token for such a resource is now refused there; pass `dpop: { required: true }` for a resource that carries the flag only in the database.

  Packages: `core`, `mcp`

- de7c772: A relative callback address whose dot segments leave a path starting with two slashes, such as `/..//other.example/`, is now refused. It was accepted as a path on your own site, and the redirect that followed went to `//other.example/`, which a browser opens on another site. This closes an open redirect on e-mail verification and on every other route that takes a relative `callbackURL`; `appendQueryParams` throws for such an address, and SAML error redirects keep it on your origin.

  Packages: `core`, `entro-auth`, `sso`

- 71bd169: Listing a user's sessions, "sign out everywhere else", revoking a session by its id and the `delete` database hooks of a bulk delete now cover every row. Each read the rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default): an account with more sessions than that kept the rest signed in after `revokeOtherSessions`, `/revoke-session` answered `status: true` for a session past the limit without revoking it, and rows past the limit were deleted without their hooks running. A bulk delete on a model without `delete` hooks no longer reads the rows first.

  Packages: `core`, `entro-auth`

- 222e1d9: `incrementOne` now counts from 0 when the counter holds no value. On SQL databases `NULL + 1` is `NULL`, so a nullable counter that was never written stayed empty however often it was incremented. For two-factor this meant the account lockout never triggered for a row created before `failedVerificationCount` existed: every wrong code left the count empty. A guard on the counter, such as `count > 0`, still does not match an empty one. The shared adapter suite checks this.

  Packages: `drizzle-adapter`, `kysely-adapter`, `test-utils`

- 7dfd19c: An account is now found by its provider and account id only when both match exactly. The lookup trusted the database's comparison, and MySQL and SQL Server compare text without regard to case by default: an account id that differed from someone else's only in case, accents or trailing spaces resolved to their account, so a sign-in through a provider that issues such ids could land in the wrong user. Rows the database returns are now compared again, character for character. Two stored accounts whose ids differ only in case no longer make each other's sign-in fail with "Multiple accounts match".

  Packages: `entro-auth`

- 0873280: Someone with more linked accounts than `advanced.database.defaultFindManyLimit` (100 by default) now has all of them read. `listUserAccounts`, unlinking, and every check that looks through a person's accounts stopped at the first page.

  Packages: `entro-auth`

- ab1faae: The admin plugin now treats `adminRoles` written in another letter case, or as a comma-separated string with spaces, as the roles they name. Start-up accepted `adminRoles: ["Admin"]` for a role called `admin`, but the rule that an admin cannot be impersonated compared the names exactly, so it never applied and one admin could impersonate another. A string such as `"admin, superAdmin"` was refused at start-up because of the space. Each entry is now resolved once to the configured role name.

  Packages: `entro-auth`

- 4617748: An IPv4 range pattern in `baseURL.allowedHosts`, such as `192.168.*.*`, now accepts IPv4 addresses only. It also accepted host names that start the same way, such as `192.168.other.test`, so a request naming such a host could set the base URL. `trustedOrigins` already applied this rule, and now applies it to a range pattern with a path too.

  Packages: `entro-auth`

- 8fb63c2: The OpenAPI document for `/delete-anonymous-user` now lists the required `message` inside the schema of its 400 response. It sat beside the schema, where the specification does not allow it, and strict OpenAPI tools refused the document.

  Packages: `entro-auth`

- f17d5cb: Signing in with a backup code no longer spends the code when the sign-in challenge has run out or been revoked. The code was removed and the failed-attempt count cleared before the challenge was checked, so a sign-in that ended in `INVALID_TWO_FACTOR_COOKIE`, for instance after a password reset ended the challenge, still cost the person a backup code.
  
  Two different backup codes used for the same account at the same moment now both succeed, where one was refused with `409`. When storing the remaining codes fails on the server, nothing is spent and the same sign-in can be tried again.

  Packages: `entro-auth`

- 0a88b96: The startup warning for a missing base URL now says, in production, that emails carrying a link are refused until one is set. Password reset, email verification, account deletion and magic link emails answer a server error without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, and until now the log said so only when the first such request arrived.

  Packages: `entro-auth`

- 04303cc: A `hooks.before` that reads the body of a SCIM User or Group write is now told so in the log. The body of those requests is read after the bearer token is checked, which is after the hook runs, so a hook that checked the body checked nothing and let the request through without a word. On those routes `ctx.body` is now an object with no fields in place of `undefined`, and the first read from it logs a warning that names the route and says where to move the check. A hook that never reads the body logs nothing, and the request itself is handled as before.
  
  A route says that it reads its own body after the hooks with `metadata.bodyReadAfterHooks: true`; the SCIM plugin sets it on its eight write routes.

  Packages: `entro-auth`, `scim`

- c0bf6bd: With secondary storage, updating a user in the last second of one of their sessions no longer stores that session without an expiry. The remaining time rounded down to zero, which storage reads as "keep for good"; the entry is now removed.

  Packages: `entro-auth`

- bde65d6: A provider sign-in whose profile lookup throws now sends the person back to the application with `error=unable_to_get_user_info`. A `getUserInfo` that rejected, such as a custom one whose request timed out, went through the callback as a 500, so the person was left on an error page of the auth server. A lookup that returned nothing was already handled this way.

  Packages: `entro-auth`

- a67daac: The client keeps notifying its other listeners after a successful call when one listener names a store that is not there. One missing store stopped every listener after it, so a session could stay stale after sign-in or sign-out when plugins were only partly set up.

  Packages: `entro-auth`

- 3377feb: A cookie cache value that is not base64url, or whose signature is not, is now ignored and the session is read from the database. Reading it threw, so a browser holding a mangled `session_data` cookie got a server error from every session request until the cookie was cleared.

  Packages: `entro-auth`

- 651408d: The JWT plugin keeps signing with its newest key, and `/jwks` keeps publishing it, however many keys the table holds. Keys were read with a plain `findMany`, which returns 100 rows in no particular order: a deployment that rotates its key could, past 100 keys, stop finding the live one, and then signed with an older key or made a new one on each request. Keys are now read newest first, the newest 1000 of them.

  Packages: `entro-auth`

- aa98816: The last login method plugin now records sign-ins by username and by phone number, as `"username"` and `"phone-number"`. Both left the previous method in place.

  Packages: `entro-auth`

- c1a0a58: A password reset request with a `redirectTo` that cannot be encoded, such as one holding half of a surrogate pair, is now refused the same way whether or not the email has an account. The address was encoded only after an account had been found, so the request failed with a server error for an email with an account and succeeded for one without, which told a caller which emails are registered. Such an address is refused before the account is looked up, and the origin check no longer trusts a callback address that is not well-formed text on any route.

  Packages: `entro-auth`

- 446a077: On MySQL, `migrate` and `generate` now create a field with a list of allowed values as a bounded `varchar` when it is unique or indexed, as they do for a string field. It was always `text`, which MySQL cannot put a key on, so the migration failed with "BLOB/TEXT column used in key specification without a key length". A field with neither stays `text`.

  Packages: `entro-auth`

- 901fd1d: `toNodeHandler` now answers `413 Payload Too Large` without stalling a client that is still uploading. It reads and throws away what is left of the body for up to a second, so the connection can be used again, and closes the connection when the body is locked, the upload stalls or the read fails.

  Packages: `entro-auth`

- efd6902: When someone is removed from an organization, leaves it, or the organization is deleted, `activeOrganizationId` (and `activeTeamId` with teams) is now cleared on every stored session that named it. It was cleared only on the session that made the change, and only when that person removed themselves, so a member an administrator removed kept the organization as active on all their devices. An application that scopes data by `session.activeOrganizationId` went on treating them as inside.
  
  The caller's cookie cache is rewritten at once, without extending the session cookie. A cached session on another device follows when `cookieCache.maxAge` runs out, so an application that must act on a removal at once reads the session with `disableCookieCache`, or checks membership.

  Packages: `entro-auth`

- 1d46ed6: The organization plugin's limits and checks now hold in large organizations. Several read their rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default), and then counted or searched that partial list:
  
  - `invitationLimit`, `teams.maximumTeams` and `organizationLimit` above 100 were never reached.
  - An owner could not leave, or change their own role, when another owner's membership lay past the first 100 members: the answer was "you cannot leave the organization as the only owner".
  - Removing a member took them out of the first 100 teams only, and they stayed a member of the rest.
  - Custom roles past the first 100 of an organization granted nothing.
  - Lists of teams, team members, a user's teams and invitations stopped at 100 rows.
  
  These now read every row, a page at a time.

  Packages: `entro-auth`

- 6ae9524: A permission check refused because the member holds more than 64 distinct roles is now logged with the organization's ID. The caller reads `TOO_MANY_MEMBER_ROLES` and the member cannot fix it, so the log tells whoever runs the server where to remove roles.

  Packages: `entro-auth`

- 4617748: A wildcard pattern in `trustedOrigins` that ends in a path, such as `https://example.com/**`, now trusts only `https://example.com`. The pattern was matched against the whole origin, so it also trusted look-alike hosts such as `https://example.com.other.test` and other ports. For `http://` and `https://` the scheme and the host are now matched separately and the pattern's path is ignored, as the URL's path already was; `https://*.example.com/*` therefore matches `https://api.example.com`. If you list such a pattern, nothing needs changing.

  Packages: `entro-auth`

- 44a8921: Concurrent `getAccessToken` and `refreshToken` calls for an account whose access token has run out no longer fail with `FAILED_TO_GET_ACCESS_TOKEN` or `FAILED_TO_REFRESH_ACCESS_TOKEN` on a provider that rotates refresh tokens. Each call used the stored refresh token on its own: the provider accepted the first and refused the rest, and some providers revoke every token of the grant when a refresh token is used twice.
  
  One call now refreshes with the provider and the others take its result, across server instances that share a database too. This needs verification values in the database. A setup that keeps them in secondary storage only behaves as before, and the in-memory adapter coordinates calls within one process.

  Packages: `entro-auth`

- 21abae0: The warning that rate limiting could not find a client IP is no longer spent on a path a custom rule exempts. It is logged once, so a request to an exempt path used it up and the first limited path went without it.

  Packages: `entro-auth`

- c271ed9: A sign-in whose state cannot be written now answers with the error meant for it: `Unable to create verification` for social and OAuth sign-in, `SSO_STATE_NOT_CREATED` for SAML. The failure escaped the handler that reports it, so the database's own error went out instead.

  Packages: `entro-auth`, `sso`

- a86f3b0: A two-factor one-time code stored through your own `storeOTP.encrypt` now verifies when the stored value contains a colon, as many ciphertext formats do (`iv:ciphertext`). The stored value was cut at its first colon to separate the attempt counter, so `decrypt` received half of it and every code was refused. It is now cut at the last one.

  Packages: `entro-auth`

- facce0e: `/two-factor/get-totp-uri` now names the `issuer` set on the two-factor plugin, as enrollment does. It named the app instead, so the address read again did not match the one first shown and an authenticator app could list the account twice.

  Packages: `entro-auth`

- 4762068: The 23 language packs now carry the SAML identity provider's errors: 32 messages, from "Unknown SAML service provider" to the signing-key rotation refusals. A person stopped on the way into an application was shown them in English whatever language the rest of the page was in. Three of its codes (`ACCESS_DENIED`, `EMAIL_NOT_VERIFIED`, `INTERNAL_ERROR`) are shared with other parts of the library and keep the packs' existing wording.

  Packages: `i18n`

- f881899: A dashboard command is taken once. `dash()` records the id of each command it accepted in the app's `verification` table until the command's timestamp runs out, and answers a second request with the same id `409 replayed` without running it, a read included. Before, a copy of a signed request could be sent again for five minutes. The record needs verification values in the database: with secondary storage and without `verification.storeInDatabase`, commands are answered `503`.

  Packages: `infra`

- 23a7e2c: On the Kysely adapter, the `contains`, `starts_with` and `ends_with` operators now find `%`, `_` and `\` in the value as characters. They were passed to `LIKE` as wildcards, so a search such as the admin plugin's user search for `_` matched every row, and a value from a request could widen a filter. The Drizzle adapter already escaped them. The shared adapter suite checks this.

  Packages: `kysely-adapter`, `test-utils`

- fb8f0dc: The memory adapter now reads a list of conditions that mixes `AND` and `OR` as the SQL adapters do: every `AND` condition has to hold, and at least one `OR` condition. It folded the list left to right, so one matching `OR` condition let through a row that failed an `AND` condition, and `deleteMany` or `updateMany` with such a list touched rows it should not have.

  Packages: `memory-adapter`

- b70aec0: Client registration now refuses an `http:` redirect URI such as `http://other.example\@localhost/callback`. Its text names an exact loopback host, so it was accepted for a native client, but a browser sends it to `other.example`: a self-registered client could have authorization codes delivered over plain HTTP to a host of its choice. A loopback redirect URI is now accepted only when the address it resolves to is that loopback host.

  Packages: `oauth-provider`

- 0873280: The OAuth client, consent and resource lists now return every matching record, in the order the records were made. They stopped at `advanced.database.defaultFindManyLimit` (100 by default). Introspection of an opaque token now merges the custom claims of every resource the token is bound to, where it read the first page of them.

  Packages: `oauth-provider`

- 74de6e1: Signing out now revokes every OAuth access token of the session, and every refresh token without `offline_access`, however many there are. They were read with a plain `findMany`, which stops at 100 rows: a session with more unrevoked tokens than that left the rest valid after sign-out. The tokens are read page by page and revoked in batches, and so are the clients told of the logout.

  Packages: `oauth-provider`

- b47afab: An authorization request with `prompt=login` now always shows the login page. When the browser's session was due for a refresh (`session.updateAge`) or was given a new token, the session cookie was set again, which was taken for a new sign-in: the request went on with the account already signed in, and the person was never asked to sign in again. Only a sign-in made since the request, which creates a new session, answers `prompt=login` now.

  Packages: `oauth-provider`

- 3b78857: A client whose stored key set is refused is now named in the log. A `jwks` over 100 keys or 64 KiB, or one that is not valid JSON, stops the client from authenticating with `private_key_jwt`; the client reads `invalid_client`, and the server now logs the client ID and the reason so the row can be repaired.

  Packages: `oauth-provider`

- 0873280: Someone with more passkeys than `advanced.database.defaultFindManyLimit` (100 by default) now has all of them listed, offered when they sign in again from their session, and kept out of a new registration. Each of the three read the first page only.

  Packages: `passkey`

- 901fd1d: The SCIM plugin now acts only on paths under the auth handler's `basePath`, matched on segment boundaries; a path of your own that merely contains `/scim/v2/` is left alone. `reconcileSCIMProjection` and `decommissionSCIMConnection` try again, up to three times, when a concurrent SCIM change gets in their way, where they used to fail with an internal error; contention that lasts still answers `409 Conflict`.

  Packages: `scim`

- cc3a868: The managed-connection calls (`auth.api.createSCIMManagedConnection` and its siblings) now raise every error with a declared code, exported as `SCIM_ERROR_CODES` and on the plugin as `$ERROR_CODES`: `SCIM_MANAGED_CONNECTION_NOT_FOUND`, `SCIM_MANAGED_CREDENTIAL_LIMIT_REACHED` and ten more. They carried a message only, so code that called them had to compare text. The messages are unchanged.

  Packages: `scim`

- 8f7ad8d: `scim()` can be listed in `plugins` by an application that compiles with `exactOptionalPropertyTypes`. Its schema was typed as "the managed connection table, or nothing", which TypeScript does not accept as a plugin schema under that option, so such an application had to cast the plugin.

  Packages: `scim`

- 9c1200d: A SCIM request refused by a size limit is now logged, with the `patch` option that raises the limit. The directory that sent the request reads the SCIM error, but whoever runs the server only saw that provisioning had stopped. The warning names the limit that was hit, such as "SCIM PATCH exceeds the maximum of 2000 operations", and the option to raise, such as `patch.maxOperations`.

  Packages: `scim`

- 59f8bf3: `auth.api.scimProvisioningDecommission` is now typed with everything it answers. Its type named `decommission` only, so the `accounts`, `groups` and `shared` of a preview, and the `forgotten` and `skipped` of `forget`, could be read only through a cast. The type is exported as `SCIMProvisioningDecommissionResult`; narrow it with `"accounts" in result` or `"forgotten" in result`.

  Packages: `scim-provisioning`

- b31aa6c: Every error the outbound provisioning plugin raises now carries a declared code, such as `SCIM_PROVISIONING_TARGET_NOT_FOUND`, `SCIM_PROVISIONING_CREDENTIALS_UNREADABLE` or `SCIM_PROVISIONING_CONFIRMATION_REQUIRED`. They are exported as `SCIM_PROVISIONING_ERROR_CODES` and on the plugin as `$ERROR_CODES`. Its errors had a message only, so an administration screen could tell them apart by text alone. The messages are unchanged.

  Packages: `scim-provisioning`

- f7041e6: SSO now reports `oidc_endpoint_redirect` when an OpenID Connect endpoint answers with a redirect on Cloudflare Workers, Deno, or another runtime that hides the redirect's status, as it already did on Node.js. On those runtimes a redirecting discovery, token, UserInfo or JWKS endpoint came back as an unexplained failure, or as an empty answer that was read as a provider without keys.

  Packages: `sso`

- 0873280: `GET /sso/providers` now lists every provider the signed-in person may see, including those of organizations they administer. It read the first `advanced.database.defaultFindManyLimit` providers of the whole table (100 by default) and picked the caller's from those, so on an instance with more providers than that, a person's own could be missing from their list.

  Packages: `sso`

- 5af324b: An OpenID Connect sign-in whose UserInfo request fails outright, by timing out or losing the connection, now sends the person to the error page with `error=invalid_provider`, as a failed token request already did. The callback answered with a server error instead.

  Packages: `sso`

- 35b570e: With `domainVerification` on, sign-in by e-mail address or domain now goes through the verified provider for that domain when an unverified provider names the same domain. The lookup took the first provider it found and then refused it as unverified, so anyone allowed to register a provider could block single sign-on for a domain they do not own by registering it first. When no provider for the domain is verified, the answer is still `SSO_DOMAIN_NOT_VERIFIED`.

  Packages: `sso`

## 2.3.0

### Minor Changes

- d0d2ac7: **Security release for Agent Auth. Clients older than this release cannot use a server on this release at all: `@entro-auth/agent` and `@entro-auth/agent-cli` 2.2.0 and earlier get `401 request_binding_mismatch` on every request, with a message saying to upgrade. Upgrade the server, `@entro-auth/agent` and `@entro-auth/agent-cli` together to this release, and run `npx @entro-auth/cli@latest migrate` (or `generate`) on every deployment**, then go through "What to do" below.
  
  What could happen before this release:
  
  - A host or agent JWT captured on its way to one endpoint, or seen by another server, could be sent to another endpoint, with another body or query, or to this server under another allowed host name, and act there.
  - A signed-in user could take over hosts and agents that had no owner yet, link a host to their account by posting its public key, or register a host's key before the host did and own it later; with dynamic host registration on, one host could register agents as another.
  - Members of an organization could manage, move or re-key a colleague's host.
  - A signed-in user could approve or deny requests that were not addressed to them, and claim autonomous agents; an approval could act on more capabilities than its request named.
  - `/agent/grant-capability` granted capabilities, including ones that need proof of presence, without that proof and for agents the user did not own.
  - A host that registered itself could make the server fetch a JWKS URL of its choice, name JWKS URLs for its agents on any server, and one origin could make the server fetch many URLs.
  - On several instances, a JWT that registers, claims, rotates, revokes or asks for a device code could be accepted once per instance, and a host's first registration JWT could be accepted again once the host existed.
  - Keys outside `allowedKeyAlgorithms`, keys with private members and keys that could not be used were accepted on some paths.
  
  What changed, and what a client or operator must do:
  
  - **Every host and agent JWT is bound to its request, on every route, with no option to turn it off.** It must carry `htu` (the configured base URL plus the endpoint's path), `htm` (the method), `ath` (the SHA-256 digest of the exact body bytes) and `htq` (the digest of the exact query string); one made for another endpoint, body or query is refused. `aud` must be this server's base URL; its bare origin, the execute endpoint and a capability's `location` are no longer accepted on this server's routes. This release's SDK and CLI send all of them, serialize each body once and send those bytes. Key rotation no longer uses `new_key_thumbprint`: the body digest binds the new key.
  - **`verifyAgentRequest(request, auth)`** checks an agent JWT on one of the app's own routes against that request: `htu` is the configured base URL's origin plus the request's path. `auth.api.getAgentSession({ headers })` without a request is refused. A service at a capability `location` on another origin checks the token with `/agent/introspect`, which now returns the verified `aud`, `htu`, `htm`, `ath`, `htq`, `jti` and `exp` to compare with the request it received, and treats a token without `aud`, or without all four binding claims, as inactive.
  - **`/capability/list` and `/capability/describe`** answer a JWT that does not verify with `401` and the `AgentAuth` challenge instead of the anonymous answer; without a JWT they still answer anonymously. An older SDK listing capabilities without an agent retries without its JWT and gets the anonymous list.
  - **Base URL.** Without a configured base URL (`baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`) the plugin refuses to start unless `NODE_ENV` is `development`, `dev` or `test`; an unset `NODE_ENV` is not development. In development and test it checks JWTs against the origin of each request, serves loopback hosts only (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`), and logs one warning. `trustProxy` has no effect and logs one warning when set. Without one configured base URL, `proofOfPresence` needs `rpId` and `origin`, and the plugin refuses to start without them.
  - **Dynamic `baseURL.allowedHosts`.** A JWT's `aud` must be the base URL the request was resolved to, and a host, with its agents, is used only under the base URL it was created under, however the host is found. Hosts record it in a new `agentHost.audience` column, written on every host the plugin creates. A host created before this release is bound to the base URL of the first request its own JWT (or one of its agents') verifies on, only while the column is empty; introspection reports an agent of a host created under another base URL as inactive.
  - **Replay protection is shared by every instance where it matters, with no configuration.** On register, claim, both key rotations, revoke, device code, `/agent/ciba/authorize`, `/agent/request-capability` and every host key proof (create, update, enroll, rotate), each `jti` is recorded in secondary storage when verification values are kept there, otherwise in the verification table with an atomic insert (rows with identifiers starting `agent-auth:jti:`, written without `databaseHooks` and removed by the verification cleanup once expired). `/capability/execute` and `/capability/batch-execute` record it in secondary storage when the deployment has one. A host JWT's `jti` is recorded under the thumbprint of the key that verified it. Other routes keep the per-process record unless `jtiCacheStorage: "secondary-storage"`.
  - **JWKS URLs** are set only by a host's owner (`/host/create`, `/host/update`, with a proof signed by a key the URL serves); `/agent/register` refuses `host_jwks_url` with `400`. `agent_jwks_url` is accepted only on the origin of the host's own JWKS URL. Besides once a minute per URL, key sets not fetched before are charged to whoever asks (the signed-in user, or the host whose key sets they are): four a minute per origin each, and 60 a minute per origin in all, so one user cannot spend another's; key sets already known keep being refreshed. URLs must be HTTPS on a public host.
  - **Hosts and agents are managed only by their owner.** Updating, revoking and reading a host, and reading, updating, revoking or granting to an agent, answer `404` to anyone else, including organization owners and admins. `/host/switch-account` is removed; moving a host to another user goes through an approval with the device's code (`force_approval`).
  - **Registering a host key takes a proof** (`host-key-proof+jwt`, signed by the key and bound to this server, the endpoint and the user, enrollment token or rotation). An app dashboard that registers hosts pastes the proof the CLI's `host-key-proof` prints instead of a bare key; a bare key is refused with `400 host_key_proof_required`, and no option accepts one.
  - **Key rotation keeps the host's id.** A host whose keys come from a JWKS URL rotates them there.
  - **Approvals** need the device `user_code`, a CIBA request addressed to the user, or ownership of the agent; an expired code no longer blocks the fresh one; an approval acts only on what its request named; a denial no longer makes the user the agent's owner; a claim needs a claim request from the agent's own host and passes proof of presence. An approval page must send the same `capabilities` and `ttl` on both proof-of-presence calls.
  - **Keys** outside `allowedKeyAlgorithms` are refused on every path: list P-256 or RSA there if your hosts use them. Keys with private members, keys that cannot be imported and RSA under 2048 bits are refused, and stored ones answer `401 invalid_public_key`.
  - **Answers:** anything a caller may not act on answers `404`, where some routes answered `403`.
  
  What to do:
  
  - Run `npx @entro-auth/cli@latest migrate` (or `generate`) on every deployment: without the `agentHost.audience` column the server refuses to start with a schema mismatch.
  - Configure the base URL; only `NODE_ENV=development`, `dev` or `test` starts without one.
  - Upgrade `@entro-auth/agent` and `@entro-auth/agent-cli` everywhere they run, with the server.
  - On Node, mount body parsers after the auth handler: a body rebuilt from its parsed value can differ from the bytes the client signed, and is refused with `401 request_binding_mismatch` ("The JWT's ath does not match the request body.").
  - With `baseURL.allowedHosts`, set the base URL of existing hosts before you deploy if you do not want their first request to choose it: `UPDATE "agentHost" SET "audience" = '<base URL>' WHERE "audience" IS NULL;`.
  - Agents that an older `disconnectAgent` removed locally after the server refused the revoke are still active: find active agents unused since the deploy and revoke them with `POST /agent/revoke` from their owner's session.
  - Review hosts and agents created while an earlier version was deployed: hosts that registered themselves (no `userId`), hosts and agents with a JWKS URL (`jwksUrl` set on a host without `userId`, or an agent's JWKS URL on another origin than its host's), grants made through `/agent/grant-capability`, and hosts or agents claimed through an approval. The host `kid` column is unique on new databases; `migrate` does not add that to an existing table, so check for duplicates (`SELECT kid, COUNT(*) FROM "agentHost" WHERE kid IS NOT NULL GROUP BY kid HAVING COUNT(*) > 1`) and add the unique index yourself.

  Packages: `agent`, `agent-auth`, `agent-cli`

- 8ac6693: The SDK can find providers through the agent directory at `https://directory.entroauth.com` by default, and treats every listing as a pointer: it uses the provider's own discovery document, never the directory's copy. `searchProviders(intent)` returns candidates (exact `host`, self-declared `name` and `description`, `state`, `keysChangedAt`, `documentChangedAt` and `warnings` for changes in the last 7 days) and no longer caches them or makes them usable by name; `getDirectoryListing(host)` returns one listing by exact host; `discoverFromDirectory(host)` refuses a listing that is not `verified` (`directory_listing_not_verified`) or whose host is not a public DNS name, fetches the origin's own `/.well-known/agent-configuration`, and refuses it when its issuer differs from the listing (`directory_listing_mismatch`). The directory is read only for these calls; capability `search` no longer queries it. A directory that is unreachable, slower than 5 seconds, redirects, or answers anything but its documented JSON (a 404 counts as "no listing" only when it is the directory's own `not_found`) throws `directory_unavailable` from those calls and never affects discovery by URL. `directoryUrl: null` turns the directory off. `allowDirectDiscovery` now defaults to `true` whether or not a directory is set; with `false`, only origins the directory lists as verified are discovered, still from the origin itself.

  Packages: `agent`

- 8ac6693: The `search_providers` tool now shows directory results as unverified pointers, and a new `get_directory_listing` tool shows one listing by exact host. Each result leads with its host, then its state, change times and any warning, and carries the provider's own name and description only under `self_declared`, with control and bidirectional characters removed and the length capped; a notice tells the model to confirm the host with the user before calling `discover_provider`. The `search` tool and the server instructions no longer say that capability search covers the directory.

  Packages: `agent`

- ef9307c: `disconnectAgent` no longer forgets an agent the server did not revoke: it removes the local connection only once the server has revoked the agent (or has no such agent), and otherwise throws the server's error and keeps the connection, where it used to report success and leave the agent active on the server. `disconnectAgent(id, { localOnly: true })`, and `entro-auth-agent disconnect <agent-id> --local-only`, remove only the local connection.

  Packages: `agent`, `agent-cli`

- 43999fa: The SDK refuses a discovery document whose issuer or endpoints are on another origin than the one it was fetched from (`untrusted_discovery`), and leaves out directory entries whose endpoints are not on their issuer's origin. Every host and agent JWT it signs is bound to the request it is sent with: `htu` (the endpoint URL), `htm` (the method), `ath` (the SHA-256 digest of the body bytes, which it serializes once and sends unchanged) and `htq` (the digest of the query string). An execution on this server's own execute endpoint names the server's base URL as `aud`; one at a capability `location` elsewhere names that location. It proves it holds its host key when it registers it: `enrollHost` and `rotateHostKey` send a host key proof, `signHostKeyProof` signs one, and `createHostKeyProof({ provider, userId })` returns one with the server, endpoint and user it is bound to, for an app's dashboard. `rotateHostKey` sends the rotation `@entro-auth/agent-auth` now requires, and `rotateAgentKey` now sends the host JWT and `agent_id` the endpoint takes (it did not work before). `claimAgent` for an agent on another host is refused with `404`. Upgrade together with the server: a server on this release refuses every request from earlier versions.

  Packages: `agent`

- d7c3a81: The agent SDK can generate and sign with ML-DSA keys: `generateKeypair({ algorithm: "ML-DSA-65" })` (also `"ML-DSA-44"` and `"ML-DSA-87"`), or `createAgentAuthClient({ keyAlgorithm: "ML-DSA-65" })` for every host and agent key the client generates. Ed25519 stays the default, and keys already in storage are kept. On a runtime whose Web Crypto API has no ML-DSA, generating such a key throws an `AgentAuthSDKError` with the code `unsupported_algorithm`. Signing with a key whose type names no algorithm the SDK signs with now throws the same error instead of trying EdDSA.

  Packages: `agent`

- d0d2ac7: `/agent/approve-capability` and `/agent/grant-capability` now answer `fresh_session_required`, `webauthn_not_enrolled` and `webauthn_required` with HTTP `403` instead of `200`; the body is unchanged. An approval page that looked for `webauthn_options` in a successful response must read it from the `403` response instead.

  Packages: `agent-auth`

- 75fc1a8: The Agent Auth plugin accepts ML-DSA host and agent keys (JWK key type `AKP`, RFC 9964) when `allowedKeyAlgorithms` lists `"ML-DSA-44"`, `"ML-DSA-65"` or `"ML-DSA-87"`. The default stays `["Ed25519"]`. ML-DSA is advertised in the discovery document and accepted only where the runtime's Web Crypto API verifies it (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with `webcrypto_modern_algorithms`); elsewhere it is dropped from the list with a warning. Like every other key type, an ML-DSA key is accepted only when its parameter set is in `allowedKeyAlgorithms`, whether it arrives in a request body, inside a host JWT, from a stored row or from a JWKS URL; a host that rotates to an ML-DSA key takes that key's JWK thumbprint as its ID.
  
  A key that names no algorithm the plugin verifies is now refused instead of being verified as EdDSA: an unknown key type, or a key whose `alg` does not match its `kty` and `crv` (for example an Ed25519 key with `alg: "ML-DSA-65"`). This also applies to keys already stored by an earlier version. Registration and key endpoints answer `invalid_public_key` or `unsupported_algorithm`, an agent or host JWT made with such a key gets `401`, and introspection reports it as inactive. RSA keys now pass registration when `allowedKeyAlgorithms` lists `"RSA"`; they used to be refused because the plugin looked for an `x` member. An `AKP` key sent to a deployment that does not allow ML-DSA now gets `unsupported_algorithm`, where it used to get `invalid_public_key`.

  Packages: `agent-auth`

- c3d115e: The i18n plugin now translates the agent auth plugin's errors, in all 23 languages. An agent auth error body keeps the protocol's `error` and `message` and gains `code`, its key in `AGENT_AUTH_ERROR_CODES`, which the translations are looked up by. An error with a message more specific than the declared one has no `code` and stays in English. The packs also gain `UNAUTHORIZED`, which the core answers some requests with.

  Packages: `agent-auth`, `i18n`

- 8ac6693: `agentConfigurationHandler(auth)` serves your discovery document at the origin root, where agents and the agent directory read it: mount it at `/.well-known/agent-configuration` and it answers `GET` with what `auth.api.getAgentConfiguration()` returns for that request, as JSON with an hour of caching, `HEAD` with the same headers and no body, and other methods with `405`. `agentConfigurationHandler(auth, { listInDirectory: false })` adds `X-Robots-Tag: entro-auth-directory: noindex` (after any `X-Robots-Tag` you pass in `headers`), which asks the agent directory not to list the origin.

  Packages: `agent-auth`

- 8ac6693: `entro-auth-agent directory` finds providers in the agent directory and checks your own origin before you submit it. `directory search <intent>` and `directory show <host>` print listings as unverified pointers, the host first and the provider's own words under `self_declared`, with any change warning (`search <intent>` prints the same). `directory check <origin>` fetches the origin's `/.well-known/agent-configuration` the way the directory does and prints what it would refuse; `--submit` then asks the directory to list the origin, only once its host answers as an agent directory, and nothing is submitted without the flag. The CLI reads `https://directory.entroauth.com` by default; `--directory-url` or `AGENT_AUTH_DIRECTORY_URL` points it elsewhere.

  Packages: `agent-cli`

- 43999fa: `entro-auth-agent host-key-proof --provider <url> --user-id <id>` prints a proof of this machine's host key, valid for 60 seconds, to paste where a provider's own dashboard registers the host. Before the proof it says which server and which user it is for, and to paste it only into that provider's dashboard. Every command sends the request-bound JWTs and proofs `@entro-auth/agent-auth` now requires; earlier versions of the CLI cannot use a server on this release.

  Packages: `agent-cli`

- d7c3a81: The `entro-auth-agent` CLI and its MCP server take `--key-algorithm <Ed25519|ML-DSA-44|ML-DSA-65|ML-DSA-87>` to choose the algorithm of the host and agent keys they generate. Without the flag, keys stay Ed25519; an unknown value is refused.

  Packages: `agent-cli`

- 2cfc9f1: Requests no schema describes are typed `unknown` in the places that still had `any`. This changes types only: check a value with a schema or with `isRecord` from `@entro-auth/core/utils/is-record` before you read a field.
  
  - `GenericEndpointContext` and `HookEndpointContext` (a hook's `matcher`, an `originCheck`, a database hook): `ctx.body` is `unknown` and `ctx.query` is `Record<string, unknown> | undefined`.
  - `@entro-auth/fetch`: `request.body` in every hook and the extra fields of `ErrorContext.error` are `unknown`, `request.query` and `request.params` are `object`, and `jsonParser` returns `unknown`.
  - `@entro-auth/call`: an endpoint's own `metadata` keys, the result of a `StrictEndpoint` without a type argument, and what the router's `onRequest` and `onResponse` return are `unknown`.
  - `@entro-auth/oauth-provider`: `OAuthAuthorizationQuery` is a type alias instead of an interface, so it can no longer be extended by declaration merging.

  Packages: `call`, `core`, `entro-auth`, `fetch`, `oauth-provider`

- a4bf143: The schema check on the Drizzle and CapyDB adapters now reads the database too, so a migration that was not applied is named before the first request instead of failing in the middle of a sign-in. It used to look at your Drizzle schema object only.
  
  **Before you upgrade:** if a table Entro Auth uses lacks a column your Drizzle schema has, or has a required column without a default that the schema does not have, every request now fails until the database is changed. Run `npx @entro-auth/cli@latest check schema` against the database first. That command now needs a connection for Drizzle.
  
  The check is one catalog query on the first use of each instance.

  Packages: `capydb`, `cli`, `core`, `drizzle-adapter`

- 2cc4e92: `perRequest` checks the schema once per isolate instead of on every request, so on Cloudflare Workers a request that needs no query opens no connection after the first. This holds for the Drizzle, CapyDB and Kysely adapters. A mismatch is checked again on the next request, so a migration is enough to recover.
  
  The pass counts for every connection `open` returns. If yours picks between databases, use one `perRequest` for each, or the others are not checked.

  Packages: `cloudflare`, `core`

- 1fe3eb7: A database `after` hook can now run for every write that committed, whatever another hook does: set `independentAfter: true` (or `{ onError }`) next to it on `create`, `update` or `delete`. Such a hook still runs when an earlier `after` hook threw, for the same write and, in a transaction, for every later write, while the caller still gets that error; its own failure goes to `onError` or the log and never fails the request. Hooks without the option behave as before.

  Packages: `core`, `entro-auth`

- 7388c3a: An update's `after` database hook is now told what the update asked for: a third argument, `{ data, where }`, holds the data handed to the adapter after every `before` hook's changes (a field the schema does not have is in it but is not stored) and the conditions the write used. Existing two-argument hooks run as before. It is the change, not the previous row, and it holds values as written (a password hash included), so do not log it as it is. After an update of several rows (`updateMany`), `where` names them.

  Packages: `core`, `entro-auth`

- cdcb71d: The relations `buildDrizzleSchema` returns are now typed, so `db.query.user.findMany({ with: { sessions: true } })` knows its result, plugin tables included. They have the types of the generated file's `authRelations`. As with the tables, they come from the type of the options: options typed as `EntroAuthOptions` give any relations, as before. When a table has two foreign keys to the same table, the second one's relation is not in the types. A misspelled relation or table name in a query on these relations, which compiled before, is now a type error.

  Packages: `core`, `drizzle-adapter`

- 2cfc9f1: `context.data` in the `onSuccess` of a client method now has the type the method resolves to, instead of `any`. It is `unknown` in the `fetchOptions` of `createAuthClient`, whose hooks see every response, in options typed `ClientFetchOption` and in Google One Tap. This changes types only, and code that reads a field the type does not have stops compiling. For the two-factor step, replace `context.data.twoFactorRedirect` with `"twoFactorMethods" in context.data`.

  Packages: `core`, `entro-auth`, `passkey`

- 36e1659: `string[]` and `number[]` fields that Drizzle keeps in a JSON column now have their type. On MySQL, SQLite, and Postgres with `arrays: "json"`, such a column was `unknown`; `generate` now writes `.$type<string[]>()` or `.$type<number[]>()` on it, and the tables from `buildDrizzleSchema` have the same types. The columns in the database do not change, so regenerating the schema gives no migration.

  Packages: `drizzle-adapter`

- fc68beb: The Drizzle adapter works with row-level security on the auth tables of any Postgres database. `rls` names the settings your policies read, such as `{ "app.role": "auth" }` or `{ "request.jwt.claims": { role: "service_role" } }`, or a database `role` to switch to. Every query then runs in a transaction that carries them, and they end with it, so a pooled connection does not pass them on.

  Packages: `drizzle-adapter`

- 476bc14: The tables `buildDrizzleSchema` returns are now typed like those of a generated schema file, with the columns of the core, your plugins and your `additionalFields`. Your own tables can reference them, join them and query across them without a generated file. Before, each was a plain Drizzle `Table`. The types come from the type of the options, so write them with `satisfies EntroAuthOptions`; options typed as `EntroAuthOptions` give plain `Table`s, as before.

  Packages: `drizzle-adapter`

- bc919fd: `accountEvents` can now report sign-ups, account changes, verified addresses, password changes, bans, two-factor changes, new sessions and organization membership, besides ended sessions and deleted accounts. Choose them with the new `events` option; the default is still `session.ended` and `user.deleted`, so an upgrade sends nothing new, and hooks are only registered for the events chosen. Each event is observed where the library writes, so changes made through `auth.api`, the admin plugin or other plugins are reported like those made over HTTP. Each event is derived from what the write itself set, so it is about the account that write changed, also when one transaction writes an account several times, as an SSO sign-in does, and when server code writes outside any request. `user.updated` names the fields that changed; apart from the account's current email and name, which events made from the account row carry, their values are not sent. No event carries a password, token or two-factor secret, free text is cleaned of control characters and capped. `AccountEvent` takes the subscribed event names as a type argument and defaults to the two original events.

  Packages: `entro-auth`

- 6e4abb0: The new `auditLog` plugin (`entro-auth/plugins/audit-log`) records what happens to accounts in the app's own `auditLog` table: the same events as `accountEvents`, each with the acting user, the impersonating administrator or agent where there is one, and the address and user agent as the app resolves them, never a secret. Each event is one insert after the change it records is committed; a request waits for it at most one second, then lets it finish in the background, and an insert the database refuses is logged with the event type and cause and never fails the request. `listAuditLog` (and `authClient.auditLog.list` with `auditLogClient()`) lets users read their own entries, organization owners and administrators their organization's, and administrators and server code every entry, with filters and a cursor that stays stable when many entries share a millisecond. Users do not see who else acted on their account, or from where, and organizations do not see members' addresses, unless the `privacy` options allow it; an act done while impersonating is shown as someone else's. With `retentionDays`, `auth.api.pruneAuditLog` deletes older entries. The log is not tamper-evident; restrict the database rights on the table if that matters. Run `npx @entro-auth/cli@latest migrate` to add the table.

  Packages: `entro-auth`

- 739a77b: A decided identity verification is now an account event, `identity.verification_decided`. The OpsisID plugin reports it when it stores a decision, from the person's return or from a reviewer's later webhook, once for each decision however often the webhook is delivered. `accountEvents` sends it to a receiver that subscribes to it, `auditLog` records it, and the `AuditLog` block's filter offers it. It carries the user's ID, the provider, its ID of the verification, the purpose, the outcome and the level, and nothing from the person's documents. Plugins report it with `reportAccountEvent` from `entro-auth/plugins`.

  Packages: `entro-auth`, `iris`, `opsisid`

- 8a8e508: The outbox plugin can now show its events and try failed ones again. `auth.api.listOutboxEvents` lists them by status and topic, a page at a time, and `auth.api.retryOutboxEvents` makes failed events pending again, by id, by topic or all of them, with their attempts counted from the start. Both are for server code only. Before, an event that ran out of attempts could be read and reset only in the database.

  Packages: `entro-auth`

- 2cd005a: `auditLogHandlers` connects the Iris UI `AuditLog` block to `auditLogClient`. The block reads the log a page at a time through `onLoad`, with the event and date filters on the server, as the person signed in, an organization's owners and administrators, or an administrator. What the server leaves out for a reader stays out of the entry, and the names the reader may know are added to the IDs. `auditLogEventTypes` names the events the log records.

  Packages: `iris`

- 6fe914f: `loadScimTokens` and `scimTokensHandlers` connect the Iris UI `ScimTokens` block to the managed connection catalog of `@entro-auth/scim`, on the server: the SCIM base URL, each token's state, expiry and last use, a new token answered once, and revoking one. The first token creates the organization's connection and later ones are added to it.

  Packages: `iris`

- e34c0ef: `loadSsoConnections` and `ssoConnectionsHandlers` connect the Iris UI `SsoConnections` block to `ssoClient`: an organization's OpenID Connect and SAML providers, the app's own addresses to give the provider before a connection exists, the DNS records that prove its domains, and removing one. A refusal about one field of the form, such as an issuer the server does not trust, is thrown as a `FieldError` for that field, and nothing the handlers answer or load holds the client secret. The contract gains `FieldError` and `fieldError`.

  Packages: `iris`

- 97ac383: An ID-JAG can now name the user by the subject the target authorization server knows them by. Set `relyingPartyClientId` on an `idJag.audiences` entry to the client ID that server has at yours, and the ID-JAG's `sub` is the one its ID tokens carry; before, a target registered with pairwise subjects could not match the user. `allowIssuance` receives the value as `sub`. Without the option, `sub` stays the user's ID.

  Packages: `oauth-provider`

### Patch Changes

- aeec35c: Discovery no longer follows a redirect to another origin, and refuses plain http except on loopback hosts: a provider whose well-known document redirects elsewhere could have had another server's name, key set and capability locations cached as its own. Every other request to a provider (capability lists and descriptions, registration, status, execution, rotation, approval flows) follows the same rule, so a body or capability arguments are never sent to another origin: a `GET` or `HEAD` follows a redirect within the provider's origin up to three times, and a redirect to another origin or to http, or of a request with a body, fails with `provider_redirect`, naming the endpoint and the target's origin. A document's `jwks_uri` must be https on the origin it was fetched from, and a capability `location`, where the SDK sends an agent JWT and arguments, must be https without credentials (another service is allowed: the provider names it, and the JWT sent there is bound to it); anything else is refused with `untrusted_discovery`.

  Packages: `agent`

- 8ac6693: A host or URL given as a provider now always selects the provider at that origin, never one whose self-declared name matches: `github.com` is discovered from `https://github.com` even when a stored provider calls itself "github.com", and a directory lookup asks for the exact host it was given (`www.example.com` no longer returns the `example.com` listing). A name that looks like a host or URL never selects a provider; other names are compared after Unicode normalization and case-folding and select a stored provider only when exactly one has that name, otherwise `provider_ambiguous`.

  Packages: `agent`

- 8ac6693: The agent tools' MCP annotations now say what each tool does, where every tool used to claim to be read-only: `execute_capability`, `batch_execute_capabilities`, `disconnect_agent`, `rotate_agent_key` and `rotate_host_key` are destructive; `discover_provider` (which stores the provider), `agent_status` (which refreshes stored grants), `connect_agent`, `request_capability`, `reactivate_agent`, `enroll_host` and `claim_agent` change state. The tools still marked read-only now write nothing: `search`, `list_capabilities` and `describe_capability` no longer store a provider discovered for the call or cache capability lists. Each tool also states whether it is idempotent and whether it reaches other services.

  Packages: `agent`

- e55731f: The Agent Auth plugin's warnings now go through the Entro Auth logger instead of `console.warn`, so `logger.level`, `logger.disabled` and a custom `logger.log` apply to them. The warnings are the same: replay protection turned off with `dangerouslySkipJtiCheck`, proof of presence without the passkey plugin, in-memory JTI or JWKS caches while secondary storage is configured, and capability names accepted unchecked. The `dangerouslySkipJtiCheck` warning is now written when the auth instance initializes rather than when the plugin is created.

  Packages: `agent-auth`

- 36f5914: Proof of presence no longer fails when the request that issues the WebAuthn challenge and the request that answers it reach different instances (Cloudflare Workers isolates, serverless functions, several processes): the answer was refused with "WebAuthn challenge expired or not found". Challenges were kept in one process's memory; they are now stored as verification values, bound to the user and the agent, valid for two minutes and usable once, also when two instances receive the answer at the same time. Approvals that need proof of presence now write verification rows with identifiers starting `agent-auth:webauthn:`; if a `databaseHooks.verification.create.before` hook refuses them, the approval request fails instead of offering a challenge that could never be answered.

  Packages: `agent-auth`

- 3ebc64f: `@entro-auth/core/oauth2` now exports `fetchWithDeadline` and `DEFAULT_OAUTH_FETCH_TIMEOUT_MS`, the 10 second deadline Entro Auth puts on requests to identity providers, and `ASYMMETRIC_SIGNING_ALGORITHMS`, `isAsymmetricSigningAlgorithm` and `idTokenAlgorithmsFromDiscovery`, the allow-list of algorithms it verifies provider ID tokens with (`Ed25519` included, per RFC 9864). Plugins can use them instead of their own timers and algorithm lists.

  Packages: `core`

- a92fbe3: On SQL Server, `migrate` and `generate` now create string columns as `nvarchar`, so names, emails and other text keep characters outside the database's code page; before, `varchar` columns under the default collation stored Greek, Cyrillic, CJK and emoji as `?`. Strings that are unique, sortable or indexed become `nvarchar(255)` (an indexed column such as `verification.identifier` was `varchar(8000)` and is now bounded to 255 characters, as on MySQL), other text, JSON, arrays and enum fields become `nvarchar(max)`, and ids stay `varchar(36)`. Existing columns are left as they are and the schema check accepts them; text already stored as `?` cannot be recovered. To store Unicode in an existing database, convert its columns as the [SQL Server adapter page](https://entroauth.com/docs/adapters/mssql#databases-created-by-earlier-versions) describes.

  Packages: `core`, `entro-auth`

- d5ebc83: On Microsoft SQL Server, tables created by `migrate` now allow several rows without a value in an optional unique column. SQL Server's unique constraint counts NULLs as equal, so the inline `UNIQUE` that `migrate` used to put on such a column allowed only one row without a value, and the next insert without one failed. A new table now gets a unique index on that column that skips rows without a value (`<table>_<column>_uidx ... WHERE <column> IS NOT NULL`), the same index `migrate` already created for columns added to existing tables. Required unique columns, and other databases, are unchanged.
  
  `migrate` does not change tables created by an earlier version: their inline constraint stays. To allow several rows without a value in such a column, look up the system-generated name of the constraint on that column, then replace the constraint with a filtered unique index:
  
  ```sql
  SELECT key_constraints.name
  FROM sys.key_constraints AS key_constraints
  INNER JOIN sys.index_columns AS index_columns
  	ON index_columns.object_id = key_constraints.parent_object_id
  	AND index_columns.index_id = key_constraints.unique_index_id
  INNER JOIN sys.columns AS columns
  	ON columns.object_id = index_columns.object_id
  	AND columns.column_id = index_columns.column_id
  WHERE key_constraints.type = 'UQ'
  	AND key_constraints.parent_object_id = OBJECT_ID('<table>')
  	AND columns.name = '<column>';
  
  ALTER TABLE <table> DROP CONSTRAINT <constraint_name>;
  CREATE UNIQUE INDEX <table>_<column>_uidx ON <table> (<column>) WHERE <column> IS NOT NULL;
  ```
  
  SQL Server requires `QUOTED_IDENTIFIER` on to create a filtered index and to insert, update or delete rows in a table that has one. Most drivers turn it on; the ODBC `sqlcmd` leaves it off unless you pass `-I`.

  Packages: `entro-auth`

- 7205eed: Generic OAuth discovery and userinfo requests now give up at the provider's `timeout` (10 seconds by default). A provider whose discovery endpoint never answered used to hang startup, and a userinfo endpoint that never answered hung the sign-in callback; now discovery that reaches the deadline skips the provider, which is retried on the next request that names it, and a stalled userinfo request fails the sign-in with `unable_to_get_user_info`. The profile requests of the built-in provider helpers (Gumroad, HubSpot, LINE, Microsoft Entra ID, Patreon, Slack, Yandex) end after 10 seconds too. An existing `timeout` now covers discovery and userinfo as well as the code exchange, refresh and pushed authorization request: a short value set for the token endpoint also bounds discovery, `0` now leaves discovery retries during a request without a deadline (they used to stop at 10 seconds), and with `discoveryHeaders` set each followed redirect gets its own deadline.

  Packages: `entro-auth`

- 81e3421: Generic OAuth providers configured with `discoveryUrl` now verify ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA`, `Ed25519` and ML-DSA). The discovery document's `id_token_signing_alg_values_supported` used to be passed to verification as it was; now only the listed algorithms it names are used, and the whole list applies when it names none of them or omits the field. `none` and `HS*` were already refused and still are. Compatibility: only a token signed with an algorithm outside the list is refused, and no algorithm a current provider is known to sign ID tokens with is outside it.

  Packages: `entro-auth`

- e24ebaf: On SQL Server, `migrate` now creates the OAuth provider, CIBA, agent auth and SCIM tables instead of failing with "may cause cycles or multiple cascade paths". SQL Server refuses a foreign key that would let one delete reach a table along two paths, so the migration keeps the declared delete rule on the first path to each table and gives the other keys `ON DELETE NO ACTION`, judged against the keys the database already holds. Existing foreign keys are not changed.

  Packages: `entro-auth`

- d8c8a3a: On SQL Server, `migrate` now gives a column that references a field other than `id` the same type and length as the column it references. Before, it created such a column as `varchar(36)`, and SQL Server refused the foreign key whenever the referenced column was longer, such as a unique `varchar(255)` string. When the referenced table already exists, the new column copies the column the database holds.

  Packages: `entro-auth`

- b0ef075: The organization plugin's declared schema type matches the schema it uses. It listed an `updatedAt` the organization table does not have, left out `metadata`, and had an invitation's `role` as required and its `expiresAt` as optional, where it is the other way round. The tables themselves are unchanged.

  Packages: `entro-auth`

- a469ad2: `originCheck` refuses a URL that is not a string with `403 INVALID_CALLBACK_URL` instead of failing with a server error. The function you pass it may now return any value, so it can read an unchecked body.

  Packages: `entro-auth`

- 883945c: A sign-in through a provider with `overrideUserInfo` on no longer writes `emailVerified` when it has not changed, so hooks and account events no longer see the address verified again at every sign-in; and an administrator's unban of a user who is not banned now leaves the user untouched.

  Packages: `entro-auth`

- 2a65e81: On SQL Server, the Kysely adapter now deletes or clears the rows that reference a row before deleting it, following each table's declared `cascade` or `set null` rule, in one transaction. Deleting a user, an OAuth client, an agent host or a session now leaves the same rows behind as on PostgreSQL, also where the migration had to create the foreign key with `ON DELETE NO ACTION`. A `cascade` key from a table to itself is the exception: deleting a row that still has children fails on SQL Server, as the database keeps that key as `NO ACTION`.

  Packages: `kysely-adapter`

- 8eb3df3: The OAuth provider no longer installs `@standard-schema/spec`. Its type declarations name the validation issue type through `entro-auth`, a peer dependency, so nothing in the package uses it any more.

  Packages: `oauth-provider`

- 22da44a: The error for an unsupported resource `signingAlgorithm` now lists each supported algorithm once; the ML-DSA names used to appear twice. Which algorithms are accepted is unchanged.

  Packages: `oauth-provider`

- 1b85c03: OpsisID requests now give up after 10 seconds and the ID token is checked against the algorithms OpsisID advertises. A discovery or session read that never answered used to hang identity verification and webhook deliveries, and a discovery that stalled once kept every later verification waiting; now each request fails at its deadline (set with the new `timeout` option), the webhook answers 502 so OpsisID retries, and the next verification runs discovery again. ID tokens signed with an asymmetric algorithm other than ES256, such as EdDSA or ML-DSA, were refused; they are now accepted when OpsisID's discovery document advertises them, while `none` and `HS*` are never accepted, and the new `algorithms` option pins the list.

  Packages: `opsisid`

- c7c70b3: OpsisID ID tokens signed with `Ed25519`, the fully-specified name RFC 9864 gives EdDSA over Ed25519, are now accepted when OpsisID's discovery document advertises it, and `algorithms` accepts `Ed25519`. `OPSISID_ID_TOKEN_ALGORITHMS` is now Entro Auth's shared allow-list, `ASYMMETRIC_SIGNING_ALGORITHMS`, which includes it.

  Packages: `opsisid`

- f2467f3: A person returning from OpsisID and the decision's webhook can now arrive at the same moment. Both used to try to create the verification, and the one that came second failed: the webhook answered 500, or the person saw an error instead of your `callbackURL`. Now one creates the row and the other updates it, and the decision is reported once. A return whose ID token was issued before the decision no longer sets a decided verification back to `review`.

  Packages: `opsisid`

- 37542fe: `opsisid()` takes a `statePrefix`, so several apps can share one OpsisID workspace. A workspace registers only a few redirect URIs; with `redirectURI` set to a shared address and a prefix per app, each verification's `state` is `<statePrefix>.<random>`, and the shared address reads the prefix and sends the browser on to that app's own `/opsisid/callback`.

  Packages: `opsisid`

- 934ab41: OIDC SSO now verifies ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA`, `Ed25519` and ML-DSA), and refuses any other algorithm before looking up a key. It used to accept any algorithm the provider's key set had a key for, other than `none` and `HS*`. Compatibility: only a token signed with an algorithm outside the list is refused, and no algorithm a current identity provider is known to sign ID tokens with is outside it.

  Packages: `sso`

- bfeb1ea: `authHandlers` now forwards `PUT`, `PATCH` and `DELETE` to the auth server as well as `GET` and `POST`. Behind a route built from it, a directory's SCIM changes, deactivations and removals never reached the auth server: TanStack Start answered them itself, with the app's page or a 404, so people a directory removed kept their access and the directory was not told why.

  Packages: `tanstack-start`

## 2.2.0

### Minor Changes

- 35deee5: New package that connects an app keeping Entro Auth embedded to Entro Auth Infrastructure, the hosted add-on now in invite-only preview. With the `dash()` plugin, sign-ups, sign-ins, failed sign-ins, sign-outs, account changes, password resets, revoked sessions and organization membership are recorded as audit events after each response, never delaying or failing a request; `getAuditLogs` reads them back. `dash()` also serves a signed endpoint through which the dashboard lists users, bans them or lifts their bans, ends their sessions and deletes them; a command runs only with the service's Ed25519 signature for this app's own address and id, and `commands: false` turns it off. The `sentinel()` plugin asks the service before an e-mail/password, e-mail code or magic link sign-up or sign-in, and for a social, generic OAuth or ID-token sign-in once the provider has named the address, and refuses the ones it blocks (a refused provider callback lands on the app's error page with `error=SENTINEL_BLOCKED`), letting requests through when the service cannot answer unless `failOpen` is false. `sendEmail`, `sendSMS` and the `infraEmail()` callbacks send the service's own templates for verification, sign-in codes, password resets, magic links and invitations. Keys are made in the dashboard under "Connected apps".

  Packages: `infra`

- aa4a8c4: New package that makes the server a SAML 2.0 identity provider. With the `samlIdp()` plugin, your users sign in to Microsoft 365, Google Workspace, Okta, Salesforce, AWS and other SAML service providers with their Entro Auth session, started from the application or from your own launcher. Responses and assertions are signed and can be encrypted per service provider; incoming requests are checked against the SAML schemas and for replay and signature wrapping; Single Logout works in both directions. Service providers are set in code or managed at runtime through an API, and each organization can have its own identity provider with its own signing keys. On Cloudflare Workers it needs the `nodejs_compat` flag.

  Packages: `saml-idp`

- f3e86d3: `persistentNameId` and `identifierSecret` are exported, so an application can compute the persistent NameID a service provider receives in SAML assertions and send the same value elsewhere, such as the `userName` or `externalId` it provisions to that service provider. `identifierSecret` accepts `{ context }` with the auth context as well as an endpoint context.

  Packages: `saml-idp`

- a19f0be: New package for SCIM 2.0 provisioning. With the `scim()` plugin, an organization's directory (Okta, Microsoft Entra ID, Google Workspace and others) creates, updates, deactivates and removes its users and groups in your app over `/scim/v2`. A connection authenticates with a bearer credential, either one you configure or one the plugin issues and rotates per organization, and sees only the resources it provisioned. Groups carry directory-owned membership, which you can map to application roles.

  Packages: `scim`

- ab674d4: New package that keeps your users' accounts in step at the applications they use. With the `scimProvisioning()` plugin, a user created, changed, banned, removed from an organization or deleted is created, updated or deactivated at each target over SCIM 2.0, Google Workspace, Microsoft Entra ID or signed webhooks, through a database queue with retries, rate limits and a scheduled run. Organizations, teams and roles can be sent as groups, organizations can connect their own targets at runtime with encrypted credentials, and status, drift, audit history and decommissioning are available through the API. An account or group that already exists at an application and was not created by this server, including one that already carries the user's `externalId` (at Entra ID, their immutableId), is taken over only when the target sets `adopt: true`, and is then never deleted by the plugin. `mapUser` may be async and receives the auth context.

  Packages: `scim-provisioning`

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

  Packages: `agent`, `agent-auth`, `api-key`, `ciba`, `cimd`, `core`, `dbsc`, `drizzle-adapter`, `entro-auth`, `expo`, `i18n`, `iris`, `kysely-adapter`, `mcp`, `oauth-provider`, `passkey`, `sso`, `test-utils`

- @entro-auth/fetch@2.2.0

  Packages: `call`, `expo`

- 00a7326: `mcp` sets up the documentation MCP server at `https://mcp.entroauth.com/mcp` and `login` signs in against `https://demo.entroauth.com` by default. The former hosts, `mcp.auth.entro314.com` and `demo.auth.entro314.com`, keep working, so an MCP client set up by an earlier version and a stored login need no change.

  Packages: `cli`

- 5f94ece: Under TypeScript 7.1, an app that exports an auth client created in another workspace package stops with TS2883 (`The inferred type of 'authClient' cannot be named without a reference to 'ReactAuthClient'`) unless the app lists `entro-auth` among its own dependencies. TypeScript 7.1 now refuses what earlier versions wrote out as an import the app could not resolve. The TypeScript page of the docs describes the setup, and nothing changes for apps that already depend on `entro-auth` directly.

  Packages: `entro-auth`

## 2.1.0

### Minor Changes

- 4cde690: A session that is not device-bound yet is offered registration again when it is renewed: turning two-factor on or off, `/renew-session`, `/email-otp/renew-session`, or a two-factor code check for a signed-in session. Before, a session renewed before its browser registered stayed unbound until it ended. This also binds sessions created before the plugin was added, the next time their user steps up. An offer made before the renewal still stops working, so a copy of it cannot bind the renewed session.

  Packages: `dbsc`

- 9ea268b: A client can exchange a refresh token for an ID-JAG, so it gets a new one after its ID token has expired without signing the user in again. Turn it on with `idJag.subjectTokenTypes: ["id_token", "refresh_token"]`; it is off by default. The refresh token passes the refresh grant's checks, a DPoP-bound one needs a proof with its key, it is not rotated, and presenting one that was already rotated revokes the grant as reuse. A pairwise client's ID token can now be exchanged too when it names its session (`sid`), which clients with logout or end session configured receive.
  
  `allowIssuance` receives a new `subject` field: `{ type: "id_token", claims }` or `{ type: "refresh_token", grantId, scopes, sessionId }`. `request.idToken` is now optional and deprecated: it is absent for a refresh-token subject. TypeScript flags code that reads `request.idToken.<claim>` without `?.`; read `request.subject.claims` after checking `request.subject.type === "id_token"` instead. Nothing changes at runtime unless you turn refresh tokens on.

  Packages: `oauth-provider`

### Patch Changes

- @entro-auth/agent@2.1.0

  Packages: `agent-cli`

- @entro-auth/fetch@2.1.0

  Packages: `call`, `expo`

- @entro-auth/drizzle-adapter@2.1.0

  Packages: `capydb`

- @entro-auth/core@2.1.0
  - @entro-auth/drizzle-adapter@2.1.0
  - entro-auth@2.1.0

  Packages: `cli`

- @entro-auth/call@2.1.0
  - @entro-auth/core@2.1.0
  - @entro-auth/drizzle-adapter@2.1.0
  - @entro-auth/fetch@2.1.0
  - @entro-auth/kysely-adapter@2.1.0
  - @entro-auth/memory-adapter@2.1.0

  Packages: `entro-auth`

- dcf245c: Server metadata now lists `id_jag_signing_alg_values_supported: ["RS256"]` when ID-JAGs are signed with RS256, and leaves the field out for any other algorithm, as draft-ietf-oauth-identity-assertion-authz-grant requires the list to include RS256. An `idJag.signingAlgorithm` that neither `jwks.keyPairConfig` nor `jwks.keyPairConfigs` names now logs a warning at start-up instead of failing silently until the first request.

  Packages: `oauth-provider`

## 2.0.0

### Major Changes

- 2f6503b: Request bodies, queries and response data that no schema describes are now typed `unknown` instead of `any`, so TypeScript makes you check them before you read a field.
  
  What changed:
  
  * `ctx.body` of an endpoint or middleware without a `body` schema is `unknown`, and `ctx.query` without a `query` schema is `Record<string, unknown> | undefined`. This covers the `ctx` of every `createAuthMiddleware` handler, so `hooks.before` and `hooks.after` in your config and in plugins. `ctx.returned` is `unknown`, and `MiddlewareResponse` allows `Record<string, unknown>`.
  * In `@entro-auth/fetch`, `EntroFetchOption` defaults `Body` and `Res` to `unknown` and `Query` and `Params` to `object`. `SuccessContext` and `FetchHooks` default to `unknown`, so `context.data` in an `onSuccess` hook is `unknown` unless the call declares its response type (`$fetch<User>(...)`). The `fetchOptions` of `createAuthClient` and its methods are typed as before. `EntroFetchError.error` is `unknown`. A `createSchema` route without an `input` schema takes a body of type `unknown`.
  * `parseStandardSchema` accepts an input of any type.
  * `@entro-auth/core/utils/is-record` exports `isRecord(value)`, which narrows an `unknown` to `Record<string, unknown>` (not `null`, not an array).
  
  What to change: narrow the value before you read it, with a schema, `isRecord` or a `typeof` check. Endpoints with a `body` or `query` schema, and calls with a declared response type, are typed as before.
  
  ```ts
  // Before
  before: createAuthMiddleware(async (ctx) => {
  	if (!ctx.body?.email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  
  // After
  before: createAuthMiddleware(async (ctx) => {
  	const email = isRecord(ctx.body) ? ctx.body.email : undefined;
  	if (typeof email !== "string" || !email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  ```
  
  `requireResourceOwnership` and `requireOrgRole` now treat a resource or organization id that is neither a string nor a number as missing, and answer `400 BAD_REQUEST`.
  
  A middleware or endpoint context passed whole to another endpoint without a `body` schema no longer type-checks, because that endpoint takes no body: pass `{ ...ctx, body: undefined }`. See the 2.0 upgrade guide for the fetch hooks and `EntroFetchError`.

  Packages: `call`, `core`, `entro-auth`, `fetch`

### Minor Changes

- e97398a: Server-side requests to an OAuth or OpenID provider now stop after 10 seconds by default. Before, they had no limit, so a provider that accepted the connection and never answered held the sign-in open indefinitely. This covers the code exchange, token refresh, client credentials, pushed authorization requests, profile and userinfo requests, signing-key fetches and remote token introspection, for social providers and generic OAuth, and the SSO plugin's OIDC token and userinfo requests.
  
  **If your provider can take longer than 10 seconds, sign-ins and refreshes through it will now fail.** Raise the limit with the new `timeout` option, in milliseconds (`0` for no limit), on that social provider or generic OAuth provider:
  
  ```ts
  socialProviders: {
    microsoft: { clientId, clientSecret, timeout: 30_000 },
  }
  ```
  
  `timeout` applies to the code exchange, token refresh, client credentials, pushed authorization requests and profile requests, and to the token checks Facebook and LINE make. Signing-key fetches always use 10 seconds.

  Packages: `core`, `entro-auth`, `sso`

- cf67965: `advanced.useSecureCookies` now also takes `"auto"` or a function `(request) => boolean`, which decide `Secure` and the `__Secure-` prefix for each request instead of once from `baseURL`. An instance reachable over `https` and a plain `http` address at the same time (a LAN or VPN address beside a TLS proxy) used to set `__Secure-` cookies on `http`, which browsers refuse, so sign-in never stuck there. It applies to the HTTP handler and to `auth.api` calls that pass `request` or `headers`; unset or a boolean behaves as before.

  Packages: `core`, `entro-auth`

- 1e17dce: `auth.api.*({ asResponse: true })` now answers an `APIError` thrown by a before hook with a `Response`, carrying its status, body and any cookie the hook set, as it already did for an error the endpoint throws. It used to reject. Calls without `asResponse` still throw, and requests through `auth.handler` still reach `onAPIError`.
  
  If you wrapped `asResponse: true` calls in `try`/`catch` for hook refusals, check the response's status instead.

  Packages: `entro-auth`

- 582ed60: The organization plugin has a new server-only `auth.api.checkMemberPermission({ userId, organizationId, permissions })` that checks a member's permissions without their session, for example for an API key or a background job. It includes dynamic roles, returns `success: false` for a user who isn't a member, and has no HTTP route. It answers for whichever `userId` it is given, so pass one from data you trust.

  Packages: `entro-auth`

- 9ab5fe6: `auth.api.verifyJWT` now refuses every token (`{ payload: null }`, with a warning) when the expected issuer or audience cannot be worked out, instead of verifying without those checks. Configure `baseURL`, or set both `jwt.issuer` and `jwt.audience` in the JWT plugin. With a dynamic `baseURL`, pass `headers: request.headers` or `request` to direct calls, or configure `baseURL.fallback`. Signing is unchanged.

  Packages: `entro-auth`

- dd576a9: Entro Auth now refuses to start in production (`NODE_ENV=production`) when `ENTRO_AUTH_SECRET`, or the current key in `secrets`, is shorter than 32 characters. It used to log a warning only. Outside production it still warns. Older `secrets` keys are not refused, so data they encrypted stays readable.
  
  **Check before upgrading:** if your production secret is shorter than 32 characters, generate a new one (`npx @entro-auth/cli secret` or `openssl rand -base64 32`) and add it as the current key in `secrets`, keeping the old one as an older version so existing sessions and encrypted data still work.

  Packages: `entro-auth`

- b475979: `sso()` and `validateSAMLTimestamp` now throw a `TypeError` unless `clockSkew` is a finite number of milliseconds greater than or equal to zero. Omit `clockSkew` for the five-minute default, or set it to `0` for exact timestamp checks.

  Packages: `sso`

### Patch Changes

- @entro-auth/agent@2.0.0

  Packages: `agent-cli`

- 3512fee: With `fallbackToDatabase`, a reference with more keys than `defaultFindManyLimit` no longer gets a partial key list cached in secondary storage, so later lists stop missing keys.

  Packages: `api-key`

- 2ec9011: Deleting or verifying an API key no longer affects a new key that reuses its ID.

  Packages: `api-key`

- 9b7fc33: Passkey sign-in and registration with `createSession` no longer include user or session fields marked `returned: false` in their responses. Sessions created from an API key now omit user fields marked `returned: false` too, in `getSession`, in `/token` JWT payloads and on every route that reads the session.

  Packages: `api-key`, `passkey`

- 7fa80a2: Cookie headers are parsed more strictly. A value that starts with a double quote but does not end with one keeps all its characters (`a="abc` used to read as `ab`), pairs whose name is not a token or whose value contains a control character are skipped, and only spaces and tabs are trimmed. A repeated name still keeps its first valid value.

  Packages: `call`

- 1255749: A throw in a router's `onRequest` or `onResponse` hook now goes through `onError` and the default error handling instead of rejecting the handler, and an error from `onRequest` passes through `onResponse`. `toNodeHandler` answers 400 when a request cannot be built (a malformed `Host` header, the `TRACE` method), passes later failures to Express's `next` when there is one and otherwise answers 500, so a plain `node:http` or Express 4 server no longer crashes. `X-Forwarded-Proto` uses its first value, so a request through several proxies gets a valid URL.

  Packages: `call`

- ef59598: Signing and verifying cookies no longer imports the HMAC key on every call. Keys imported from string secrets are cached (up to 64, least recently used first out), and concurrent calls for the same secret share one import. This saves one to three key imports on each session read.

  Packages: `call`

- ccddbc8: `init` now writes environment variables only to `.env.local` when it exists, or to `.env` otherwise, so template and environment-specific files such as `.env.sample` or `.env.production` no longer receive a generated `ENTRO_AUTH_SECRET`. Variables already defined in `.env` or `.env.local`, including ones declared with `export`, are not added again, an env file that cannot be read stops `init` instead of being skipped, and the next steps name the file the social provider credentials go to.

  Packages: `cli`

- b758948: The runtime mode is read the same way in bundled and server environments: `NODE_ENV` comes from a bundler's replacement, Node.js, Deno, Bun, or the Worker's bindings, in that order. Test mode now requires `NODE_ENV=test`; a `TEST` variable no longer turns it on. The `env` helper returns only string values.

  Packages: `core`

- 2ebbd8c: Leave the mapped Cloudflare user `name` empty instead of falling back to `profile.email` when both `first_name` and `last_name` are absent. Existing rows are unchanged on regular sign-in unless `overrideUserInfoOnSignIn` is enabled, and account linking can also update them when `account.accountLinking.updateUserInfoOnLink` is enabled.

  Packages: `core`

- fdc7a80: Concurrent reads of the same request state now share one initialization, and a value set while initialization is pending remains available to later reads.

  Packages: `core`

- e24c357: `adapter.findMany` with `select` now omits unselected fields from returned rows and skips running field and adapter output transforms on them, matching `findOne`. Adapters that remap output keys (such as `_id` to `id`) keep selected fields matched by their output name.

  Packages: `core`

- d7b0a34: An ID token with more than one audience is now accepted only when its `azp` (authorized party) claim names one of the configured client IDs, as OpenID Connect Core requires. Before, a token issued to another client that also listed this one as an audience could sign a user in.

  Packages: `core`

- 3ae34a2: Remote key sets used to verify JWTs are now bounded: a key set larger than 64 KiB is refused, whether its declared length or the body as it streams is over, and the cache of key sets fetched by URL keeps the 100 most recently used URLs instead of growing without limit. Real key sets are a few KiB, so verification is unchanged for them.

  Packages: `core`

- 6653cc7: Email OTP and magic link sign-in for unverified users, SIWE nonces, and the SAML and DPoP replay checks no longer fail on MySQL or SQL Server tables whose `id` column is `varchar(36)`, as the CLI generates them. A single-use marker whose full id the column rejects as too long is stored under its first 36 characters instead.

  Packages: `core`, `entro-auth`

- 5259950: The Roblox social provider now forwards `codeVerifier` during authorization URL creation and token exchange to support PKCE.

  Packages: `core`

- 2ebbd8c: Forward PKCE `codeVerifier` for Discord, Linear, and Twitch OAuth flows, and omit `code_verifier` from Zoom token requests when `pkce` is disabled.

  Packages: `core`

- 1762cc3: On PostgreSQL, `consumeOne` no longer deletes and returns a row whose `where` stopped matching while it waited on a concurrent write. It now consumes the next matching row instead, or returns `null`.

  Packages: `drizzle-adapter`

- 2976640: `drizzleAdapter` now refuses `transaction: true` at start-up on Drizzle's synchronous SQLite drivers (`node:sqlite`, better-sqlite3, `bun:sqlite`, Durable Object SQLite, Expo). Those drivers commit as soon as the transaction callback returns, before the adapter's writes run, so the option never rolled anything back. If you set it on one of them, remove it or set it to `false`; nothing else changes.

  Packages: `drizzle-adapter`

- bdeaed4: A throwing plugin hook, a failing rate-limit storage, or a database schema mismatch no longer ends a plain Node server. Such errors now go through `onAPIError` and answer with an error response instead of rejecting `auth.handler`: an `APIError` keeps its status and JSON body, anything else returns an empty 500. With `onAPIError.throw: true` the handler still rejects. Unexpected errors are also reported once, through `onAPIError.onError` when it is set and through the logger otherwise, instead of a second time with `console.error`; with `logger.disabled: true` and no `onAPIError.onError` they are not printed at all.

  Packages: `entro-auth`

- 4cbb4f9: CAPTCHA now protects configured endpoints under the resolved auth base path, including custom paths in `baseURL` or `ENTRO_AUTH_URL`. Existing endpoint paths and wildcard patterns that include the mount path continue to work.

  Packages: `entro-auth`

- 453495d: The browser client now reads `navigator.onLine` again when it mounts after every client unmounted, so connectivity changes made while nothing was mounted are no longer missed. Before, a client remounted after going offline could keep refetching the session as if online, and a client remounted after coming back online could skip refetches. Mounting does not trigger a session fetch, and runtimes without `navigator.onLine` keep the last known state.

  Packages: `entro-auth`

- 4eff481: The compact cookie cache is now read only when its text is exactly what the server signed.

  Packages: `entro-auth`

- 060ad56: Cookie cache payloads for `rememberMe: false` sessions now expire after `session.cookieCache.maxAge`, like remembered sessions, instead of a fixed 60 seconds (`compact`) or 5 minutes (`jwt` and `jwe`).

  Packages: `entro-auth`

- 229b868: `/device/approve` and `/device/deny` now have the same rate limit as `/device`: each allows 5 requests per IP address over the device code lifetime, so a signed-in attacker can no longer try user codes against them without limit.

  Packages: `entro-auth`

- a45b968: JWT signing with an explicit key ID now stops at the key's expiration instant, matching the JWKS endpoint when the grace period is zero.

  Packages: `entro-auth`

- 2d6fa00: RSA keys saved before the JWT plugin stored each key's algorithm now keep signing and verifying with RS256 when `keyPairConfig.alg` is set to a non-RSA algorithm, instead of being published under that algorithm and failing.

  Packages: `entro-auth`

- 71576d0: Enabling `rotationInterval` on a deployment that already has a signing key for an algorithm the plugin can create now rotates that key at the next signature once it is older than the interval, keeping the retired key published for the grace period. Previously, keys created without an expiry were reused indefinitely. With a custom `adapter`, keys without an expiry are not retired. If an OAuth resource pins the old key with `signingKeyId`, pin it to the new key after rotation.

  Packages: `entro-auth`

- 45758f2: Fix magic-link verification URL construction when `basePath` is `"/"` or includes trailing slashes.

  Packages: `entro-auth`

- bd6794a: Run `getAccountFields` when a sign-in or account link goes through `oAuthProxy`. Before, the proxied flow skipped it, so its fields were not stored on the account and its rejections did not stop the sign-in.

  Packages: `entro-auth`

- bd6794a: Keep the user fields from `mapProfileToUser` when a sign-in or account link goes through `oAuthProxy`. Before, the preview server dropped them, so optional fields stayed empty, defaulted fields got their default, and required fields made the sign-up fail. Upgrade preview deployments together with production, because an older preview can fail the sign-up when a mapped string field looks like a date.

  Packages: `entro-auth`

- bd6794a: Apply `overrideUserInfoOnSignIn` when a returning user signs in through `oAuthProxy`. Before, the proxied sign-in left the stored user unchanged.

  Packages: `entro-auth`

- a118d10: Use the resolved preview auth mount path for OAuth proxy completion callbacks when the preview server uses an embedded path, environment URL, root mount, or trailing slash.

  Packages: `entro-auth`

- e831c36: A social sign-in with `requireEmailVerification` now gets a session on the sign-in where the provider first reports an existing user's email as verified. That sign-in used to fail with `email_not_verified`, even though it marked the email verified, and only the next sign-in worked.

  Packages: `entro-auth`

- ce78fc7: The OpenAPI document from the `openAPI()` plugin now describes enum fields (`type: ["free", "pro"]`) under `components.schemas` as `{ "type": "string", "enum": [...] }`. They were written with the list of values as their `type`, which is not valid OpenAPI.

  Packages: `entro-auth`

- 59445af: The OpenAPI document from the `openAPI()` plugin now describes `json` fields under `components.schemas` with an empty schema, which accepts any JSON value. They were written as `"type": "json"`, which is not an OpenAPI type, so schema validators and client generators refused the document.

  Packages: `entro-auth`

- 2086ab7: Accepting an invitation checks the membership limit again after creating the member, so two acceptances can no longer both take the last place. A refused acceptance removes only the membership and the team memberships it added, and returns the invitation to pending. A `membershipLimit` of `0` is now honoured by acceptance and `addMember` instead of falling back to 100, an invitation is refused for someone who is already a member, and an invitation that lists the same team twice still selects that team.

  Packages: `entro-auth`

- 2d95d50: When you pass a `teamId` to `addMember`, Entro Auth checks the team limit before creating the organization membership. If you use a `maximumMembersPerTeam` callback, Entro Auth rechecks membership and organization capacity after it returns.
  
  If the team fills between the initial check and final admission, Entro Auth still rolls back the new membership.

  Packages: `entro-auth`

- a7cf91d: Two `/organization/invite-member` requests for the same address and organization at the same moment no longer both create a pending invitation and send two emails. The request that stored its invitation second removes it and answers `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION` before any email is sent.

  Packages: `entro-auth`

- 026934a: `/organization/create` now answers 400 `ORGANIZATION_ALREADY_EXISTS` when a concurrent request takes the same slug between the slug check and the insert. It used to answer 500 with the database's unique constraint error.

  Packages: `entro-auth`

- 1121070: `getFullOrganization` without `membersLimit` now returns up to `membershipLimit` members (100 by default), as documented. It used to stop at the database adapter's page size, so raising `membershipLimit` did not show more members. A `membersLimit` above `membershipLimit` no longer fails with "User not found for member", and `membersLimit: 0` returns no members. An app that raised `advanced.database.defaultFindManyLimit` above 100 without setting `membershipLimit` now gets 100 members here, not the page size; set `membershipLimit` or pass `membersLimit` for more.

  Packages: `entro-auth`

- b4b6b8c: `listMembers` and `getFullOrganization` now read members' users in lookups of at most 90 ids. With more than about 100 members, `listMembers` sent every id in one query, which goes over Cloudflare D1's limit of 100 bound parameters.

  Packages: `entro-auth`

- 1b45c56: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that another send replaced before the resend could extend its expiry. It sends a new code instead.

  Packages: `entro-auth`

- 806354c: A passkey whose removal the database has not confirmed (on a database without transactions, or when the commit's outcome is unknown) can no longer sign in or answer a second step. It used to keep working until a retried removal went through. Retrying the removal still clears it.

  Packages: `entro-auth`, `passkey`

- b758948: The built-in default secret is now refused in production wherever it appears: as `secret` when a `secrets` list is set, as a version in `secrets` or `ENTRO_AUTH_SECRETS`, and when the process also sets `TEST`. Before, those cases started with a secret anyone can read in the source.

  Packages: `entro-auth`

- 6653cc7: Verifying a magic link or email OTP no longer fails with a server error when another verification for the same unverified user finishes at the same moment. A single-use marker that its holder has already released is taken over instead of reported as a failure, and when an insert fails for another reason, the original database error is reported.

  Packages: `entro-auth`

- f1dc9c2: Password reset links issued before the password was reset or changed now answer `INVALID_TOKEN` instead of setting a new password. A link now records a keyed digest of the password it replaces. Upgrade servers that share verification storage together: a server on an older version cannot read links issued by this one.

  Packages: `entro-auth`

- a7b78a1: `getMigrations()` no longer warns that `string[]` and `number[]` fields have a different type in the database on SQLite and MSSQL, where Entro Auth stores these arrays in text columns.

  Packages: `entro-auth`

- 8f9f705: Fix SvelteKit auth route matching when `baseURL` includes an embedded auth path, ends in a slash, or comes from environment variables, while preserving app routing when `basePath` is empty and matching dynamic fallback mounts.

  Packages: `entro-auth`

- ac4ba35: Verifying a two-factor backup code with `disableSession: true` during sign-in now consumes the two-factor challenge and clears its cookie instead of leaving the challenge open to OTP reuse. Previously, the backup code was removed while the challenge record and cookie remained active.

  Packages: `entro-auth`

- 45b49f8: A two-factor sign-in can now be retried after backup-code verification returns 409 because another request changed the user's backup codes at the same time. Before, the retry failed with `INVALID_TWO_FACTOR_COOKIE` and the user had to sign in with their password again. The same now applies when saving the remaining backup codes throws, for example from a custom `storeBackupCodes.encrypt`.

  Packages: `entro-auth`

- 9cb20c1: A TOTP code now verifies only once. Before, a code accepted by `verifyTOTP` or `verifyTwoFactorCode` was accepted again within its time window, on the step-up path and on a new sign-in challenge. A reused code now fails with `INVALID_CODE`, so apps that verified the same code twice must keep the first result or ask for the next code. Two requests sent with the same code at the same moment can both succeed when `advanced.database.generateId` is `"serial"`, `false`, or a function.

  Packages: `entro-auth`

- 040f00a: A trusted-device cookie now lets only one sign-in skip the second factor before it is rotated. Before, several sign-ins sent at the same moment with the same cookie could all skip the challenge and each receive a new trusted-device cookie.

  Packages: `entro-auth`

- ef255c6: With secondary storage and `verification.storeInDatabase`, updating a verification value no longer overwrites a value another request stored meanwhile, so lookups no longer return a replaced code.

  Packages: `entro-auth`

- 3a38c32: Fixed a deadlock in email and phone number OTP password resets on single-connection databases such as SQLite.

  Packages: `entro-auth`

- ceae3de: Fix the session endpoint URL passed to Nuxt's `useFetch` when the Vue client's configured `baseURL` or `basePath` ends in a trailing slash.

  Packages: `entro-auth`

- 6c87695: An authorization request without `redirect_uri` now shows "redirect_uri is required" on the error page instead of "invalid redirect uri". The error code stays `invalid_redirect`, and the provider still does not redirect to the client.

  Packages: `oauth-provider`

- 1a2c85e: Confirming an RP-initiated logout in Chromium-based browsers now follows the redirect to the client's registered `post_logout_redirect_uri`, including any redirect the client makes after it. The confirmation page no longer sends a `form-action` Content-Security-Policy directive, which those browsers also applied to the redirects after the form submission and used to block them.

  Packages: `oauth-provider`

- e5b9a56: The end-session endpoint no longer redirects to the client after the user confirms logout for a request whose `id_token_hint` failed validation. The user still sees the confirmation page and then the logged-out page, even when the request carries a `client_id` and a registered `post_logout_redirect_uri`.

  Packages: `oauth-provider`

- ad5df9d: Session-end OAuth logout now loads only unrevoked access and refresh tokens for the session, so already-revoked rows are not listed for revocation or back-channel delivery.

  Packages: `oauth-provider`

- 12641e3: Clients linked to more resources than `defaultFindManyLimit` no longer get `invalid_target` from the token endpoint for a linked resource, and refreshing such a Client ID Metadata Document client no longer fails on a duplicate resource link.

  Packages: `oauth-provider`

- 16ff6b8: The cache of resources listed in `cachedResources` is now kept per provider instance instead of per process, so two auth instances in one process no longer share resource policies. A database read that started before a resource was updated or deleted can no longer write the old row back into the cache.

  Packages: `oauth-provider`

- 3d34f6b: When signing in resumes an authorization request, `signup.shouldRedirect` and `postLogin.shouldRedirect` now receive `headers` for the session that just signed in. Before, those headers carried the previous session or none, so `auth.api` calls made with them failed or returned the previous user's data.

  Packages: `oauth-provider`

- f97173c: `addPasskey({ label })` names a passkey in your app without changing the account name in the user's password manager. `addPasskey({ name })` still sets both; with both options, `name` sets the account name and `label` the stored label.

  Packages: `passkey`

- 160b2f7: A SAML assertion without an `ID` is now refused with `invalid_saml_response` ("SAML assertion is missing an ID") instead of being accepted without replay protection. The SAML library already refuses such responses in the supported version; the plugin no longer relies on it.

  Packages: `sso`

- b475979: SAML sign-in now checks the bearer confirmation deadline (`NotOnOrAfter` on the `SubjectConfirmationData` whose `Recipient` matches) and keeps each used assertion ID reserved for the whole window in which the assertion could be accepted. Configure your IdP to send `NotOnOrAfter` on that element, even when `requireTimestamps` is off.

  Packages: `sso`

- 3099cd9: The SAML encryption algorithm policy (`onDeprecated`, `allowedKeyEncryptionAlgorithms`, `allowedDataEncryptionAlgorithms`) now applies to signed responses, and runs before decryption. It checked the content samlify returned after parsing, which for a signed response no longer holds the encrypted assertion, so the policy was skipped. Every encryption method of every encrypted assertion is checked, whatever its namespace prefix, and a malformed response is refused with `SAML_INVALID_XML`.

  Packages: `sso`

- d83c8c1: Signing out of one SAML session no longer removes the logout records of other browsers signed in with the same `NameID`, so the IdP's later logout still ends them. Local sign-out completes even if that cleanup fails, and SP-initiated logout sends the browser's own `SessionIndex`.
  
  An IdP logout request with a `SessionIndex` ends the matching sessions, including an older browser's, and the only stored session when it has no index. An explicitly empty index ends none. Without a `SessionIndex`, the most recent stored session ends, together with the current browser's session when it belongs to the same provider and `NameID`; with `saml.wantLogoutRequestSigned`, every stored session for that provider and `NameID` ends. A session that fails to end keeps its records, so a repeated request can end it.

  Packages: `sso`

## 1.10.5

### Patch Changes

- @entro-auth/agent@1.10.5

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.5

  Packages: `call`, `expo`

- @entro-auth/drizzle-adapter@1.10.5

  Packages: `capydb`

- 06380e0: `upgrade` and `init` now install into a project that is itself the root of a pnpm workspace. They ran a plain `pnpm add` there, which pnpm refuses (`ERR_PNPM_ADDING_TO_ROOT`), so `upgrade` put `package.json` back and stopped.

  Packages: `cli`

- @entro-auth/core@1.10.5
  - @entro-auth/drizzle-adapter@1.10.5
  - entro-auth@1.10.5

  Packages: `cli`

- @entro-auth/call@1.10.5
  - @entro-auth/core@1.10.5
  - @entro-auth/drizzle-adapter@1.10.5
  - @entro-auth/fetch@1.10.5
  - @entro-auth/kysely-adapter@1.10.5
  - @entro-auth/memory-adapter@1.10.5

  Packages: `entro-auth`

- @entro-auth/oauth-provider@1.10.5

  Packages: `mcp`

## 1.10.4

### Patch Changes

- 643b95c: The plugins' types are back again: 1.10.3 was built by the publish workflow, whose build had the same problem as 1.10.1, and typed the plugins as the bare `EntroAuthPlugin`. Every build now produces the full types. Upgrade from 1.10.3 to 1.10.4.

  Packages: `agent-auth`, `ciba`, `cimd`, `entro-auth`, `expo`, `i18n`, `oauth-provider`

- @entro-auth/agent@1.10.4

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.4

  Packages: `call`, `expo`

- @entro-auth/drizzle-adapter@1.10.4

  Packages: `capydb`

- @entro-auth/call@1.10.4
  - @entro-auth/core@1.10.4
  - @entro-auth/drizzle-adapter@1.10.4
  - @entro-auth/fetch@1.10.4
  - @entro-auth/kysely-adapter@1.10.4
  - @entro-auth/memory-adapter@1.10.4

  Packages: `entro-auth`

## 1.10.3

### Patch Changes

- @entro-auth/agent@1.10.3

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.3

  Packages: `call`, `expo`

- 99e248e: `migrate` and `runMigrations()` through the Drizzle adapter leave row-level security and policies on the auth tables as they are. The schema never declares them, so drizzle-kit planned to turn row-level security off, and the whole migration was refused for any database that enables it.

  Packages: `drizzle-adapter`

- 6228dd9: A refusal a plugin answers before the endpoint runs, such as the captcha's `MISSING_RESPONSE`, now goes through the plugins' `onResponse` like the rate limiter's, so the i18n plugin translates it. It came back in English whatever the request's language.

  Packages: `entro-auth`

- @entro-auth/oauth-provider@1.10.3

  Packages: `mcp`

## 1.10.2

### Patch Changes

- 8e99a52: The plugins' types are back: in 1.10.1 the published declarations typed `bearer`, `jwt`, `emailOTP`, `twoFactor`, `admin` and the other plugins as the bare `EntroAuthPlugin`, so `auth.api` lost their endpoints and applications failed to type-check. The code is unchanged; upgrade from 1.10.1 to 1.10.2.

  Packages: `agent-auth`, `ciba`, `cimd`, `entro-auth`, `expo`, `i18n`, `oauth-provider`

- @entro-auth/agent@1.10.2

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.2

  Packages: `call`, `expo`

- @entro-auth/drizzle-adapter@1.10.2

  Packages: `capydb`

- @entro-auth/call@1.10.2
  - @entro-auth/core@1.10.2
  - @entro-auth/drizzle-adapter@1.10.2
  - @entro-auth/fetch@1.10.2
  - @entro-auth/kysely-adapter@1.10.2
  - @entro-auth/memory-adapter@1.10.2

  Packages: `entro-auth`

## 1.10.1

### Patch Changes

- @entro-auth/agent@1.10.1

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.1

  Packages: `call`, `expo`

- d6c3124: The CLI now installs with the project's own package manager: its `packageManager` field, lock file or workspace config decide before the program that started the CLI. `npx @entro-auth/cli upgrade` in a pnpm project used to install with npm and write a `package-lock.json`.

  Packages: `cli`

- da53a7e: `migrate` and `runMigrations()` through the Drizzle adapter now work on tables the built-in Kysely migrations made. An existing column's default, its nullability and a type of the same kind (`timestamptz` where the Drizzle schema says `timestamp`) are left as they are and listed, as the built-in migrations do, instead of refusing the whole migration. A change to a type of another kind is still refused. The Drizzle adapter docs now say that tables from a direct database connection need `camelCase: true`.

  Packages: `cli`, `core`, `drizzle-adapter`

- c76f0cd: The Drizzle adapter takes `arrays: "json"` to store `string[]` and `number[]` fields as `jsonb` on Postgres, as the built-in migrations of a direct database connection made them. Without it, an application moved from a direct connection to `buildDrizzleAdapter` wrote those fields as JSON strings, which broke the OAuth provider's client registration. The default stays native arrays, as `generate` writes them.

  Packages: `drizzle-adapter`

- c76f0cd: An application that has `drizzle-kit` installed builds again with the Drizzle adapter 1.10. The adapter's migrations loaded drizzle-kit with an import Next.js followed, so the build bundled drizzle-kit and failed on the database drivers it names; it is now loaded only when migrations run.

  Packages: `drizzle-adapter`

- @entro-auth/oauth-provider@1.10.1

  Packages: `mcp`

## 1.10.0

### Minor Changes

- 0fd5388: `npx @entro-auth/cli@latest migrate` and `runMigrations()` now work with the Drizzle adapter on PostgreSQL. With `drizzle-kit` installed, they create the auth tables, columns and indexes the database is missing, in one transaction, and keep the built-in migrations' rules: only additions run, a required column without a default is not added to a table with rows, what the auth tables no longer have stays in the database, and other tables are left alone. `runMigrations()` now also works in `entro-auth/minimal` with such an adapter. On MySQL and SQLite, apply the schema with drizzle-kit as before.

  Packages: `cli`, `drizzle-adapter`, `entro-auth`

- 0fd5388: Adapters can plan their own migrations with an optional `getMigrations` member, returning the statements to run, the reasons they may not run (`unsafeChanges`), and `runMigrations`. `runMigrations()` and the CLI's `migrate` use it when an adapter has it.

  Packages: `core`

- 5577632: `buildDrizzleAdapter((relations) => drizzle({ client, relations }), { provider })` from `@entro-auth/drizzle-adapter/build-schema` makes the Drizzle adapter with the auth schema built from your options: no schema file, and your own driver and client. Use it in place of a direct database connection through Kysely.

  Packages: `drizzle-adapter`

- 375a739: `buildDrizzleSchema(options, { provider })` from `@entro-auth/drizzle-adapter/build-schema` builds the auth tables and their Relations v2 part as Drizzle objects at run time, so an application can use the Drizzle adapter without a generated schema file. It builds the same schema `npx @entro-auth/cli@latest generate` writes, including plugin tables, renamed models and fields, number or UUID ids, plural table names, camelCase names and a Postgres `schemaName`.

  Packages: `drizzle-adapter`

### Patch Changes

- @entro-auth/agent@1.10.0

  Packages: `agent-cli`

- @entro-auth/fetch@1.10.0

  Packages: `call`, `expo`

- @entro-auth/oauth-provider@1.10.0

  Packages: `mcp`

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

  Packages: `agent`, `agent-auth`, `agent-cli`, `api-key`, `call`, `capydb`, `ciba`, `cimd`, `cli`, `cloudflare`, `core`, `dbsc`, `drizzle-adapter`, `entro-auth`, `expo`, `fetch`, `i18n`, `iris`, `kysely-adapter`, `mcp`, `memory-adapter`, `oauth-provider`, `opsisid`, `passkey`, `sso`, `tanstack-start`, `test-utils`

### Patch Changes

- 691ec24: The CapyDB adapter now asks for `@capydb/drizzle` 1.11.2 or later and `@capydb/kv` 2.1.0 or later, still below their next major versions. Projects on older CapyDB releases need to upgrade them.

  Packages: `capydb`

- 691ec24: `@entro-auth/core` now asks for `jose` 6.3.1 or later as its peer dependency. Projects on an older 6.x release of `jose` need to upgrade it.

  Packages: `core`

## 1.8.0

### Minor Changes

- d56566b: The Agent Auth SDK's client and storages are created by factory functions instead of classes: the `AgentAuthClient` class is `createAgentAuthClient(options)`, `MemoryStorage` is `createMemoryStorage()`, `KVStorage` is `createKVStorage(kv, options)`, and the CLI's `FileStorage` is `createFileStorage(dir, encryptionKey)`; call them without `new`. `AgentAuthClient` stays as the client's type, the storages return the `Storage` interface, and `AgentAuthSDKError` is still a class. Methods behave as before and can be destructured or passed as callbacks.

  Packages: `agent`, `agent-cli`

- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

  Packages: `agent`, `agent-auth`, `agent-cli`, `cli`

- cc8fecd: Add `@entro314labs/entro-auth-agent-auth`, the Agent Auth Protocol server plugin (agent identity, registration, and capability-based authorization).

  Packages: `agent-auth`

- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

  Packages: `agent-auth`, `api-key`, `capydb`, `ciba`, `cimd`, `cli`, `cloudflare`, `core`, `drizzle-adapter`, `entro-auth`, `expo`, `i18n`, `iris`, `kysely-adapter`, `mcp`, `memory-adapter`, `oauth-provider`, `opsisid`, `passkey`, `sso`, `tanstack-start`, `test-utils`

- 36fa10e: `BetterCallError` is `EntroCallError`, the symbol that carries an `APIError`'s response headers is `Symbol.for("entro-call:api-error-headers")` (read it through the exported `kAPIErrorHeaderSymbol`), and the generated OpenAPI document's default description is "Entro Auth Open API".

  Packages: `call`

- 0e3b9c6: Route paths follow rou3 1.0's patterns. A path with more than one `*`, `**`, `:name+` or `:name*` now throws when the router is created; use a regex group such as `/file-([^-]+)-([^-]+).png` to capture several parts. A bare `**` match puts its value under `params["0"]` (typed `string | undefined`); `params._` still carries it at runtime, but is now typed as an optional, deprecated `string | undefined`, so code that reads it as `string` no longer compiles.

  Packages: `call`

- 5ee1a1b: The router, the fetch client and the crypto utilities are part of this repository now: `@entro314labs/entro-auth-call` and `@entro314labs/entro-auth-fetch` are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `createHash`, …).
  
  An application that imported `better-call`, `@better-fetch/fetch` or `@better-auth/utils` directly has to import the new packages instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

  Packages: `call`, `core`, `entro-auth`, `fetch`

- 89c7dbb: Add `@entro314labs/entro-auth-capydb`: a database adapter for CapyDB built on `@capydb/drizzle`, which can run every auth query under a row-level-security context and retries reads after a scale-to-zero pause, and `capydbKvStorage`, a secondary storage on CapyDB K/V.

  Packages: `capydb`

- dd55cd5: CIBA requests now accept `acr_values` and RFC 9396 `authorization_details`, which `/oauth2/bc-authorize` used to ignore.
  
  Requested ACR values reach `authenticationContext.resolve` as `requestedAcrValues` when the user approves from the link, and `sendNotification` receives them as `acrValues`. To accept authorization details, list each type in the new `authorizationDetailsTypes` option with a `validate` function. The user sees the details in `sendNotification` and on the consent page, `completeCibaRequest` can narrow them with `authorizationDetails`, and the granted details are returned in the token response, in a JWT access token, and at introspection of an opaque access token. A detail with `locations` goes only to a token for one of those resources, and a detail without `locations` goes to every token. When the user approves authorization details, the request is issued no refresh token. Without `authorizationDetailsTypes`, a request that carries `authorization_details` now fails with `invalid_authorization_details` instead of being approved without them.
  
  The `cibaRequest` model has two new columns, `acrValues` and `authorizationDetails`. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM, before you upgrade.

  Packages: `ciba`

- a136236: CIBA deployments can now approve requests only on their own page or app, with the new `approvalPage` option, so the provider's consent page can no longer approve a request and skip that path's checks.
  
  Set `approvalPage` to a path or URL to send users there with the request as `ciba_request_id`, or to `false` to send no link, as when your own app shows the request. With either value, `/oauth2/authorize` no longer approves CIBA requests, and your server records each decision with `auth.api.completeCibaRequest`. `resultPage` is required only without `approvalPage`, and TypeScript rejects it alongside `approvalPage`. Without `approvalPage`, requests are approved through the provider's pages as before.
  
  `CibaOptions` is now a type alias instead of an interface, so code that extends it with `interface` must use an intersection type instead.
  
  `CibaNotification.url` is now optional: it is absent when `approvalPage: false`. A `sendNotification` that uses `url` as a string must check for `undefined` to typecheck, even though the default configuration always sets it.

  Packages: `ciba`

- 9cb5cd0: A client can now register the authorization details types it will request with `authorization_details_types` (RFC 9396 §10), and CIBA rejects a request for any other type with `invalid_authorization_details`.
  
  Registration fails with `invalid_client_metadata` when a listed type is not in `authorizationDetailsTypes`. A client without the field may still request every configured type.

  Packages: `ciba`

- 128541d: A CIBA request the user approved from the link can no longer be redeemed after the user deletes or narrows the consent that approval stored. The client's poll gets `invalid_grant`. Because the link records one decision, only a consent given again through another request, for the same client, scopes, and reference, makes it redeemable. Requests approved with `completeCibaRequest` and requests of a client with `skip_consent` are not checked.
  
  The `cibaRequest` model has a new `approvedViaConsent` column. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM, before you upgrade.

  Packages: `ciba`

- a136236: CIBA can now issue delegated access tokens that name the user as `sub` and an agent or other actor as the RFC 8693 `act` claim.
  
  Return the actor from the new `resolveActor` option, which runs at `/oauth2/bc-authorize` after the client authenticates and the user is found. Return only an actor your server has verified, such as the authenticated client, and set `sub_profile: "service"` on a client or agent actor so pairwise clients do not read its `sub` as a pairwise subject. Throw an `APIError` from `resolveActor` to refuse the request. `sendNotification` receives the actor as `actor`, and the consent page receives it as JSON in the `actor` query parameter. A JWT access token carries `act`, and introspection of an opaque access token returns it. A delegated token gets no refresh token, and its returned `scope` leaves out `offline_access`. Without `resolveActor`, tokens are issued as before.
  
  The `cibaRequest` model has a new `actor` column. Run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM, before you upgrade.

  Packages: `ciba`

- a136236: CIBA deployments can now read a pending request on their own approval page with the new server-only `auth.api.getCibaRequest({ body: { requestId, userId } })`. It returns what to show the user (client, scopes, resources, binding message, ACR values, authorization details, actor, and expiry), or `null` when `completeCibaRequest` would refuse the request as unknown, such as a decided or expired request or one for another user, and when the client no longer exists. `sendNotification` now also receives the requested `resources`.

  Packages: `ciba`

- 25f7617: Add `@entro314labs/entro-auth-ciba`, OpenID Connect Client-Initiated Backchannel Authentication (CIBA) for `oauthProvider()`. A client that knows who it is acting for, such as an AI agent or a support tool, asks for a user by `login_hint` at `/oauth2/bc-authorize`. Your `sendNotification` callback sends that user a link, the user approves or denies on your existing sign-in and consent pages, and the client collects tokens at `/oauth2/token`, either by polling or after the server calls it back (`deliveryModes: ["poll", "ping"]`).
  
  Consent is always shown, only the user the client named can decide, and your consent page receives the client's `binding_message` to display. Clients register `backchannel_token_delivery_mode`, and for ping `backchannel_client_notification_endpoint`, through dynamic registration, a client metadata document, or admin client creation, and registration rejects unsupported values. Clients must authenticate at both endpoints, so public clients cannot use CIBA. `resolveUser` receives the requesting client, so with open registration you can accept only identifiers that client was already given.
  
  The plugin adds a `cibaRequest` table. Run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `ciba`

- a136236: Removed the `allowPublicClients` option. CIBA requires client authentication at the backchannel and token endpoints (CIBA §7.1), so clients registered with `token_endpoint_auth_method: "none"` are now always rejected with `invalid_client`. If you set `allowPublicClients` during the beta, remove it and register those clients with a secret or with `private_key_jwt`.

  Packages: `ciba`

- 0be0e23: Let your own app collect a CIBA decision, such as a one-tap approval from a push notification, and record it with `auth.api.completeCibaRequest`. `sendNotification` now receives the `requestId` to pass back, together with the `userId` your app authenticated and the decision. The call refuses a decision for any user other than the one the client named, and approved scopes must stay within the request and include `openid`. You can also pass the `authTime`, `acr`, and `amr` your app established, and they are issued in the ID token. A ping client is called back as it is after a decision from the link.

  Packages: `ciba`

- 296133c: Device authorization and CIBA clients that poll the token endpoint with a missing or invalid DPoP proof now receive `invalid_dpop_proof` and can poll again with a valid proof. Previously the rejected poll used up the approved device code or CIBA request, so the user had to approve again. Clients that send valid proofs, or no proof when none is required, are unaffected.
  
  Extension grants that consume a one-time credential can call `provider.resolveConfirmation()` before the claim and pass its result to `issueTokens` as `confirmation` to get the same behavior.

  Packages: `ciba`, `oauth-provider`

- e1aa7a4: Setup errors and warnings about conflicting OAuth provider extensions now say which extensions are involved. For example, a duplicate grant type fails with `OAuth Provider extension "ext-a" and extension "ext-b" both register grant type "…"`. Before, the message named only the grant type.
  
  Extensions accept an optional `name` for these messages. Plugin authors can pass their plugin's id to `extendOAuthProvider()`:
  
  ```ts
  extendOAuthProvider(ctx, { name: "my-plugin", grants: { /* ... */ } });
  ```
  
  An extension without a `name` is described by its position in registration order and, when it registers one, a grant type or similar, such as `unnamed extension #2 (grant type "…")`. The CIBA, CIMD, device authorization, and token exchange extensions are named after their plugins.

  Packages: `ciba`, `cimd`, `oauth-provider`

- 2417879: Metadata documents can now carry registration fields that an OAuth provider extension declares, such as CIBA's `backchannel_token_delivery_mode`. They are stored in the client's `metadata` and validated by the extension. A refresh replaces them, so a field removed from the document is removed from the client. Other unknown members are still ignored. Setups without such an extension are unaffected.

  Packages: `cimd`

- b4d43de: A flood of refused `client_id` URLs can no longer use up the metadata fetch budget and make allowed clients fail with `temporarily_unavailable`. A URL that URL validation or `isMetadataDocumentUrlAllowed` refuses is now refused before the budget applies, so it always answers `invalid_client` with status 400, where it could previously answer 429 once the budget was spent. `isMetadataDocumentUrlAllowed` now runs once for each request that needs a fetch, including requests that join a fetch already in flight, and still does not run on a fresh cache hit.

  Packages: `cimd`

- eb4d642: `createCimdMetadataResolver` lets a runtime that builds its auth instance for each request share one metadata cache, one set of fetch limits, and in-flight fetches between those instances. Create the resolver once with the transport and the fetch and validation options, then pass it to `cimd({ metadataResolver })`: each request still saves the client with its own context, and a request waits at most 10 seconds for each fetch that another request started. Setting `fetchClientMetadataResource` or another resolver option next to `metadataResolver` is a type error and throws when the plugin is created.

  Packages: `cimd`

- 6c3a105: OpenID Connect clients can choose the algorithm that signs their ID tokens and back-channel logout tokens with `id_token_signed_response_alg`. The value must be one of the algorithms in `id_token_signing_alg_values_supported`: the JWT plugin's primary algorithm or one listed in `jwks.keyPairConfigs`. Clients that omit it keep the primary signing key. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `npx @entro314labs/entro-auth-cli@latest generate` for an ORM, to add the optional `idTokenSignedResponseAlg` column to `oauthClient`.

  Packages: `cimd`, `oauth-provider`

- ea3f984: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.

  Packages: `cli`, `entro-auth`

- e5fcffa: New package for Cloudflare Workers. `perRequest` gives every request its own database connection and auth instance, since a Worker cannot use one request's socket in another and a client created at module level fails once two requests overlap. The `cloudflare()` plugin reads the visitor's address from `CF-Connecting-IP`, so the rate limit counts per visitor instead of counting everybody together.

  Packages: `cloudflare`

- 0f8d7ab: `@entro314labs/entro-auth-core/utils/ml-dsa` adds `mlDsa`, post-quantum signatures (ML-DSA-44, ML-DSA-65 and ML-DSA-87, FIPS 204) with the same shape as `ecdsa`: generate keys, import PKCS#8, SPKI and `AKP` JWKs (RFC 9964), sign and verify with an optional context, and export.
  
  It runs on the runtime's Web Crypto API (Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); elsewhere each call rejects.

  Packages: `core`

- 2ccd347: `@entro314labs/entro-auth-core/utils/ml-kem` adds `mlKem`, post-quantum key encapsulation (ML-KEM-768 and ML-KEM-1024, FIPS 203) to use instead of `rsa.encrypt`: generate and import keys, encapsulate and decapsulate a 32-byte shared key, as bytes or as a non-extractable `CryptoKey`.
  
  It runs on the runtime's Web Crypto API (Node.js 24.7.0 or later, Bun 1.4 or later, Deno 2.9 or later, Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); elsewhere each call rejects with an error that says so.

  Packages: `core`

- adeaa88: `createOTP` from `@entro314labs/entro-auth-core/utils/otp` takes a `hash` option, `"SHA-1"` (the default), `"SHA-256"` or `"SHA-512"` as RFC 6238 allows, used by `hotp`, `totp`, `verify` and the `algorithm` parameter of `url`; any other name throws a `TypeError`.
  
  Not every authenticator app honors `algorithm`, so keep SHA-1 unless you control which apps your users scan with.

  Packages: `core`

- 3d49f34: `rsa` from `@entro314labs/entro-auth-core/utils/rsa` can sign: `rsa.generateSigningKeyPair` creates the RSA-PSS keys that `rsa.sign` and `rsa.verify` take, `rsa.importKey` imports a JWK for `"sign"` or `"verify"`, and both key pair generators accept a 3072-bit modulus.
  
  Before, `rsa.generateKeyPair` made only RSA-OAEP keys, which `rsa.sign` rejected. The modulus and hash parameters are typed `RSAModulusLength` and `RSAHash`, exported from `utils/type`.

  Packages: `core`

- 2ea4915: Plugin authors can now reject a resolved session with the new `validateSession` plugin option. Entro Auth calls it on every session lookup, including cookie-cache hits and endpoints that require a session, and before the multi-session, admin, one-time-token, and OAuth provider plugins reuse a stored session. A plugin that looks up a session itself can call `isSessionAccepted` from `@entro314labs/entro-auth/api` before issuing that session's cookies.
  
  A rejected session counts as signed out: it is not refreshed, and its cookies are not re-issued. Signing out with a rejected session, or with one that could not be checked because its lookup failed, clears that browser's cookies and keeps the session stored, where sign-out used to delete it. The multi-session plugin skips rejected sessions when it lists, switches to, revokes, or signs out sessions, and a confirmed OAuth provider logout that finds only a rejected session clears the browser's cookies and keeps the session.
  
  Apps without a plugin that sets `validateSession` keep the current behavior, except that redeeming a one-time token for an expired session no longer sets that session's cookie before failing, and a confirmed OAuth provider logout with no current session now clears the browser's session cookies.

  Packages: `core`, `entro-auth`, `oauth-provider`

- 26a2c44: Apple profile mappings must handle optional private-email status, user status, and pictures, and boolean or string email-verification claims.

  Packages: `core`

- 5cbccf3: The Apple provider signs its own client secret. Pass `signingKey: { teamId, keyId, privateKey }` (the contents of the `.p8` file) in place of `clientSecret`, and the secret Apple asks for is signed when a token request needs one, reused for a day, and signed again before it ends. An application no longer has to sign the JWT itself with `jose`, or replace it before Apple's six-month limit. A `clientSecret` passed in is still sent as it is.

  Packages: `core`, `entro-auth`

- fb7ab26: `CognitoProfile` now has optional profile and token claims, accepts boolean or `"true"`/`"false"` verification values, and exposes custom claims as `unknown`; update profile mappings to handle missing values and narrow custom claims. Verification values are normalized to booleans, ID-token names also fall back to `cognito:username`, and token verification supports both documented issuer formats.

  Packages: `core`

- 19850f2: `RobloxProfile` scoped fields are now optional, `picture` also permits `null`, and custom claims are `unknown`; update profile mappings accordingly. Missing avatars preserve stored images when profile updates are enabled.

  Packages: `core`

- 9854901: Spotify profile mappings must handle nullable display names, omitted email, and nullable image dimensions. A missing display name leaves the local name unset while raw profile fields remain available.

  Packages: `core`

- f3e2877: `createPrivateKeyJwtClientAssertionGetter` now signs client assertions for the authorization server's issuer by default when it knows the issuer, as RFC 10070 §4 requires. Generic OAuth passes the issuer from the provider's discovery document, and also passes it to custom `getClientAssertion` functions as `issuer`. The `okta` and `microsoftEntraId` helpers withhold it, so they keep signing for the token endpoint URL that those providers document.
  
  Without a known issuer, the getter still signs for the token endpoint URL. For a server that accepts only its token endpoint URL, set `audience: "token_endpoint"`. With `audience: "issuer"`, a request without a known issuer fails instead of falling back to the token endpoint.
  
  An assertion now carries the JOSE header `typ: "client-authentication+jwt"` only when its audience is the known issuer. Every other assertion, such as one signed for a token endpoint URL that is not the issuer or one signed without a known issuer, keeps `typ: "JWT"`, because the explicit type signals the issuer-only audience and some authorization servers enforce that audience when they see it. `signPrivateKeyJwtClientAssertion` takes a new `issuer` option, the known issuer, for this choice.

  Packages: `core`, `entro-auth`

- d3b8f2a: Add `session.cookieCache.claims`: derived claims, such as the person's role in their active organization, carried in the cookie cache and read without a database by `getCookieCache`.

  Packages: `core`, `entro-auth`

- 78666e1: `validateAuthorizationCode`, `refreshAccessToken`, `clientCredentialsToken`, and `pushAuthorizationRequest` accept a `fetch` option, so a request can go through `createDpopFetch` to send DPoP proofs.

  Packages: `core`

- fa54cfd: `@entro314labs/entro-auth-core/oauth2` exports `pushAuthorizationRequest`, which sends an authorization request to a pushed authorization request endpoint (RFC 9126) and returns the URL to redirect the browser to.

  Packages: `core`

- 179f2bf: `validateAuthorizationCode`, `refreshAccessToken`, `clientCredentialsToken`, and `pushAuthorizationRequest` accept an `issuer` and pass it to client assertion getters, so a getter created with `createPrivateKeyJwtClientAssertionGetter({ audience: "issuer" })` can sign for it.

  Packages: `core`

- 7e635bc: Discord profile mappings now handle optional metadata and expose avatar decoration, collectible, and primary guild details. Missing email verification defaults to false.

  Packages: `core`

- e2bcd77: Client apps can now send DPoP-bound requests with `createDpopFetch` from `@entro314labs/entro-auth/oauth2/dpop-client`. It signs a proof for each request, keeps server nonces per origin, and retries once on `use_dpop_nonce`. The subpath uses only Web Crypto and Fetch, so it adds no server code to a browser or edge bundle.

  Packages: `core`, `entro-auth`

- e69b81b: The `DpopBindingErrorCode` and `DpopProofErrorCode` types exported from `@entro314labs/entro-auth-core/oauth2` now include `use_dpop_nonce`, so exhaustive checks over either type must handle it. DPoP checks return this code only when you pass a `nonce` option, so code that does not require nonces needs the new case only to typecheck:
  
  ```ts
  function describe(code: DpopBindingErrorCode): string {
  	switch (code) {
  		case "invalid_token":
  			return "Invalid access token";
  		case "invalid_dpop_proof":
  			return "Invalid DPoP proof";
  		case "use_dpop_nonce":
  			return "Retry with the nonce from the DPoP-Nonce header";
  	}
  }
  ```

  Packages: `core`

- b91d155: The OAuth provider can require server-provided DPoP nonces (RFC 9449 §8 and §9). A nonce stops a client from using DPoP proofs it signed ahead of time. Set `dpop: { nonce: { required: true } }` on `oauthProvider()` or `mcp()`. The token and UserInfo endpoints then answer a proof without a current nonce with `use_dpop_nonce` and a fresh nonce in the `DPoP-Nonce` header. Successful DPoP responses carry the next nonce. The token endpoint checks the nonce before it redeems an authorization code, device code, or refresh token, so the client's retry still succeeds. Nonces are derived from the auth secret and are not stored, so any instance that shares the secret accepts them.
  
  Resource servers can require nonces too. Pass `dpop: { nonce: { required: true, secret } }` to `verifyAccessTokenRequest`, answer failures with `createResourceServerChallenge`, and send the next nonce with `createDpopNonce({ secret })` from `@entro314labs/entro-auth/oauth2`. Responses the library builds with a nonce are marked `Cache-Control: no-store`; mark your own nonce-bearing responses the same way. `requireMcpAuth` and the resource client created with your auth instance default to the auth secret and the provider's nonce lifetime.

  Packages: `core`, `mcp`, `oauth-provider`

- 5b5093e: Dropbox profile types now include account status, locale, referral links, pairing status, account type, team policies, and root information. Update custom profiles to supply the required fields, including `home_path` for team roots, and handle omitted profile photos and missing or `null` team information.

  Packages: `core`

- de9fb2b: Electron desktop sign-in now completes only after required two-factor verification and the other sign-in after-hooks, regardless of plugin order, and authorization codes require the issuing browser session to remain valid until exchange. Plugin after-hooks on credential sign-in routes now run after the built-in two-factor challenge and must handle a null new session while verification is pending.

  Packages: `core`, `entro-auth`

- 50dfb4a: Facebook Limited Login profile callbacks now accept tokens without name, email, or picture claims. Profile mappings must handle these omitted values.

  Packages: `core`

- 41ebe9a: `LinearUser.avatarUrl` is now required and typed as `string | null`; custom profiles must include it, and mappings must handle `null`. Null avatars preserve stored images during enabled profile updates, and authorization scopes are comma-separated.

  Packages: `core`

- 73f87f6: Identify Polar accounts by their userinfo subject and expose the scoped, nullable userinfo claims in `mapProfileToUser` instead of unrelated user profile fields.

  Packages: `core`

- 7a3a84f: `GithubProfile.id` and account counters are now numbers. Profile mappings must handle nullable details and omitted scope-dependent fields, including `twitter_username`. Private-account and enterprise fields are available when returned by GitHub.

  Packages: `core`

- 3e80e84: GitLab profile mappings must handle nullable details and omitted conditional fields. `locked` is now a required boolean; null avatars leave stored images unchanged when profile updates are enabled.

  Packages: `core`

- e16087e: Let `internalAdapter.updateUser` take a guard: `updateUser(userId, data, { where, missed })` makes the update conditional on the row, checked by the write itself in one statement, and throws what `missed` returns when the row no longer holds it. Nothing is written then and no database hook runs after. A plugin that decided on the row's state can so make a write that lands late change nothing.

  Packages: `core`, `entro-auth`

- 9acad1f: Hugging Face profile mappings must iterate over organization arrays and can read optional plan and security restrictions. Organization roles are strings; use `securityRestrictions` instead of the deprecated SSO and MFA flags.

  Packages: `core`

- 21caea7: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.

  Packages: `core`, `entro-auth`, `i18n`

- ba26532: `internalAdapter.renewSession(token)` gives a live session a new token and makes it fresh, keeping its id and expiry. A plugin that has just had the person prove who they are can use it in place of creating a session and deleting the old one, which ends everything issued in the old session. It resolves null, and changes nothing, for a session that is unknown, expired or revoked, when another call renewed it first, or when a `session.update.before` hook refuses.

  Packages: `core`, `entro-auth`

- 6da60b5: Apps where clients sign in or link accounts with a provider ID token (for example from a native Google or Apple SDK) can now bind each token to one request. Set `requireIssuedIdTokenNonce: true` on a social provider. Clients then fetch a single-use nonce with `authClient.idToken.nonce({ provider })`, pass it to the provider's SDK, and send it with the ID token to `signIn.social` or `linkSocial`. A request without an issued nonce, or reusing one, is rejected with `400 INVALID_ID_TOKEN_NONCE`. The option is off by default, and providers without it behave as before.
  
  One change applies to every provider that uses built-in verification: an opaque (non-JWT) token, such as a Facebook Graph access token, is now rejected when the request also sends a `nonce`, because the token cannot carry one. A custom `verifyIdToken` must compare the nonce to the token's claim itself. Opaque tokens sent without a nonce are still accepted.
  
  Expired verification rows are now also deleted when a single-use value, such as a magic link, an OTP, or an issued nonce, is used. Before, cleanup ran only when a value was looked up. `verification.disableCleanup` turns off both.

  Packages: `core`, `entro-auth`

- d46e6ca: `KakaoProfile.kakao_account` is now optional, so profile mappings must handle its absence. Authorization requests separate consent scopes with commas as documented by Kakao.

  Packages: `core`

- 1f46266: `KickProfile.user_id` is now a number. Update custom profile mappings and `getUserInfo` callbacks that previously treated it as a string.

  Packages: `core`

- 4e13e16: `SlackProfile` email and profile claims are now optional, and custom claims are `unknown`; update profile mappings accordingly. The built-in provider and Generic OAuth helper use POST for userinfo and reject Slack errors returned with HTTP 200.

  Packages: `core`, `entro-auth`

- 4d4196f: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).

  Packages: `core`, `entro-auth`, `kysely-adapter`

- 3ddca15: LinkedIn profile callbacks now accept locale language tags such as `en-US`. Profile mappings must read `locale` as a string instead of a country/language object.

  Packages: `core`

- a9aa12e: Notion users without an avatar now keep their existing profile image when profile updates are enabled. Update custom mappings to handle optional `type`, nullable `name` and `avatar_url`, and missing `image` values as `undefined` instead of `null`. Custom mappings can now access optional `person.email_verified` metadata.

  Packages: `core`

- a7d4b48: `MicrosoftEntraIDProfile` timestamps are numbers, `groups`, `acrs`, and `xms_cc` are string arrays, `in_corp` is boolean, and conditional claims and profile photos can be omitted. Update profile mappings to handle these types and missing values.

  Packages: `core`

- badd3a0: `NaverProfile.response` personal fields are now optional. Profile mappings must handle omitted details and supply an email when Naver does not share one.

  Packages: `core`

- 8b2944c: Paybin now uses its published `/oauth/*` endpoints and returns UserInfo data instead of stored ID-token claims. Profile mappings must handle omitted email, and custom ID-token sign-ins using the default profile reader must also supply `accessToken`.

  Packages: `core`

- cbf3a97: PayPal profile types now reflect omitted names, email, and verification claims when personal permissions are not granted. Missing email verification defaults to false; profile mappings must supply an email when the provider omits it.

  Packages: `core`

- 4dcff54: A plugin can now act when a user's password is reset by declaring `onPasswordReset`. It receives the `userId` and the endpoint context after `/reset-password`, `/email-otp/reset-password`, or `/phone-number/reset-password` saves the new password. It runs after the user's sessions are revoked when `emailAndPassword.revokeSessionsOnPasswordReset` is on, and also for a user with no live session, which a session hook cannot see. When a hook throws, the other plugins' hooks still run, and the request then fails with the first error. The reset has already taken effect.

  Packages: `core`, `entro-auth`

- ca2b94f: Social providers now accept `tokenEndpoint`, `userInfoEndpoint`, and `jwksEndpoint` next to `authorizationEndpoint`, so you can point a provider at a local OAuth emulator or a sandbox. WeChat also accepts `refreshTokenEndpoint`. The `tokenEndpoint` override is the audience of a `private_key_jwt` client assertion, and `jwksEndpoint` changes only where ID token signing keys come from, so the provider's own issuer is still required.

  Packages: `core`, `entro-auth`

- 1904e6f: Reflect Google's optional ID token claims in `GoogleProfile` and treat an absent email verification claim as unverified.

  Packages: `core`

- efabf96: `RailwayProfile.email`, `name`, and `picture` are now optional to reflect granted scopes. Profile mappings must supply an email when the provider omits it.

  Packages: `core`

- 2326bad: Generic OAuth providers with an `Authorization` entry in `authorizationHeaders`, in any letter case, now fail at startup with an error naming the provider. Before, Entro Auth sent that header to the token endpoint, where it could conflict with the client authentication from `clientSecret` or `tokenEndpointAuth`. To send a provider-specific `Authorization` header, set it from `customizeRequest`. The custom method adds no client credentials. Your hook must also set every credential the provider requires, such as a `client_id`, a secret, or a client assertion:
  
  ```ts
  tokenEndpointAuth: {
    method: "custom",
    customizeRequest({ body, headers }) {
      body.set("client_id", providerClientId);
      headers.authorization = `Provider ${providerCredential}`;
    },
  },
  ```
  
  Direct calls to `validateAuthorizationCode`, `authorizationCodeRequest`, `refreshAccessToken`, or `refreshAccessTokenRequest` from `@entro314labs/entro-auth-core/oauth2` that pass `authorization` in `headers` now throw. Configs without an `Authorization` entry are unaffected.

  Packages: `core`, `entro-auth`

- 1267a9f: `emailAndPassword.allowSetPassword` serves `POST /set-password`: a first password for an account that has none, from a fresh session. `setPassword` stays server-only, so an account screen had to go through a route of the application's own. The new route is off by default, refuses a session older than `session.freshAge` and an account that already has a password, and is held to the password length limits, the Have I Been Pwned check and the rate limit of the other password routes.

  Packages: `core`, `entro-auth`

- 179f2bf: Custom token endpoint authentication hooks now receive `endpointType`, which is `"token"` for token requests and `"pushed_authorization_request"` for pushed authorization requests, so a hook can authenticate each one the way the provider expects. Hooks and client assertion getters also receive the authorization server's `issuer` when Entro Auth knows it.

  Packages: `core`, `entro-auth`

- 93dd5d1: Twitch now returns current profile data instead of stored ID-token claims. Profile mappings must handle optional fields, and custom ID-token sign-ins using the default profile reader must also supply `accessToken`.

  Packages: `core`

- 959a9c6: Nested `TwitterProfile` entity objects, arrays, and URL details can now be omitted or `null`; update typed reads to handle both. The types also include description cashtags, mentions, and URL preview metadata; request extra `user.fields` on `/2/users/me` in custom profile lookups.

  Packages: `core`

- dd5b072: `verifyAccessTokenRequest` now rejects an `Authorization` header that has no scheme, or a scheme other than `Bearer` or `DPoP` such as `Basic`, without an `error` code, the same as a request with no `Authorization` header (RFC 6750 §3.1).
  
  - **Breaking:** the thrown 401 no longer has `error: "invalid_token"` or `error_description` in its `body`. Code that matched `body.error === "invalid_token"` to catch this case should check for a 401 without `body.error` instead.
  - `createResourceServerChallenge` and the MCP handler now answer such a request with a `Bearer` challenge that has no `error` or `error_description`, only its `resource_metadata` link.

  Packages: `core`

- a020f5f: `user.imageValidator` decides which addresses a profile picture may have. A signed-in person could set `image` to any address through `/update-user`, which breaks a page that renders it through an image optimizer with an allow-list. It takes a Standard Schema: a request that sets a refused picture is answered 400 `VALIDATION_ERROR`, and a refused picture from a provider is left out while the sign-in goes on. Nothing changes without the option.

  Packages: `core`, `entro-auth`

- be4ca72: VK profile callbacks now accept phone numbers as strings. Profile mappings must treat `user.phone` as a string instead of a number.

  Packages: `core`

- 98fed80: Zoom profiles now support phone number, WeChat, and Alipay login types (`11`, `21`, and `23`). Profile mappings with exhaustive login-type checks must handle these values.

  Packages: `core`

- 676fadf: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.

  Packages: `core`, `entro-auth`, `i18n`

- b41b7d9: New `@entro314labs/entro-auth-dbsc` plugin binds sessions to the device that signed in, using Device Bound Session Credentials, so a session cookie copied to another machine, for example by cookie-stealing malware, no longer authenticates there or signs the user out.
  
  In a browser that implements the protocol, as of December 2026 Chrome on Windows (Chrome 145 and later) and macOS (Chrome 147 and later, turned on gradually by Google), the browser keeps a private key in the device's secure hardware, and Entro Auth then accepts the session only with a short-lived cookie that the browser renews by signing with that key. Browsers that do not implement it keep ordinary sessions. A copied bound cookie still works until it expires, within 10 minutes by default. A session renewed in place, such as when two-factor is turned on or by `/renew-session`, keeps its binding.
  
  Adding the plugin requires a migration for the new `session.dbscPublicKey` field.

  Packages: `dbsc`

- c7a7926: Generate non-nullable Drizzle Relations v2 columns for fields whose `required` flag is omitted. Regenerating existing schemas may require a nullability migration. Backfill existing `NULL` values before applying `NOT NULL` constraints.

  Packages: `drizzle-adapter`

- ef9ab63: Server code can now call `auth.api` as a user without request headers, through `auth.api.$asUser(userId)`, for agents, queue workers and scheduled jobs that act for a user who is not making the request.
  
  This is an explicit opt-in to a call without headers: a session endpoint called without headers and without `$asUser` is still refused, with `Headers is required` as before. Only the methods `$asUser` returns take `headers` as optional, in their types too.
  
  Each call gets a session for the user that lives in memory for that call only. Nothing is written, no session hook runs, none of the user's own sessions is used or changed, and no session cookie is ever set for it; a change an endpoint makes to that session holds for that call only. The endpoint's own checks (membership, roles, ownership) still run against the user. Endpoints that need a person to be present, those that ask for a fresh session or read the session again before a sensitive change (password, email, revoking sessions, deleting the user, two-factor), refuse with `SESSION_NOT_FRESH`. Before the call runs, its session goes through every plugin's `validateSession`, so a user whose sessions a plugin rejects, such as one banned with the admin plugin, is refused with `UNAUTHORIZED`. There is no HTTP route for it, and an unknown user is refused with `USER_NOT_FOUND`. `$asUser` is not enumerable on `auth.api`.

  Packages: `entro-auth`

- e758954: OAuth access, refresh and ID tokens are encrypted at rest by default: `account.encryptOAuthTokens` now defaults to `true`.
  
  Tokens stored in plain text before the upgrade are still read. Set `encryptOAuthTokens: false` if you encrypt tokens yourself in `databaseHooks`.

  Packages: `entro-auth`

- ecae410: The JWT plugin signs with ML-DSA-65, a post-quantum signature, by default on runtimes whose Web Crypto API supports it (Node.js 24.7.0+, Deno 2.8.2+, Cloudflare Workers with `webcrypto_modern_algorithms`), and falls back to EdDSA with a start-up warning elsewhere.
  
  A `keyPairConfig` you set is used as before. A deployment that already holds an EdDSA key keeps signing with it until that key expires; the upgrade guide shows how to move it. The OAuth provider's discovery document lists `EdDSA` beside `ML-DSA-65` in `id_token_signing_alg_values_supported`. To keep EdDSA, set `jwt({ jwks: { keyPairConfig: { alg: "EdDSA" } } })`.

  Packages: `entro-auth`, `oauth-provider`

- ba241cd: `auth.api.signJWT` can now set the token's `typ` and `cty` header and choose the signing key with `signingKeyId` or `signingAlgorithm`. The plugin still sets `alg` and `kid` from the selected key, and a `header` with any other member is rejected with a 400 error. `signingAlgorithm` accepts every algorithm the plugin signs with, ML-DSA included. With a custom `jwt.sign` function, the header and the key selection are passed to that function.

  Packages: `entro-auth`

- e758954: A password reset revokes all of the user's sessions by default: `emailAndPassword.revokeSessionsOnPasswordReset` now defaults to `true`.
  
  With the OAuth provider plugin, the reset also revokes the user's OAuth tokens unless `revokeGrantsOnPasswordReset` is `false`. Set `revokeSessionsOnPasswordReset: false` to keep other sessions.

  Packages: `entro-auth`, `oauth-provider`

- 0a507c4: The two-factor plugin adds `auth.api.verifyTwoFactorCode`, a server-only check of a code from the authenticator app or a backup code, for a sign-in your server runs for a native app or a CLI, which has no session and no two-factor cookie.
  
  Check the user's first factor before you call it. It creates no session and sets no cookie. It follows the second step of a browser sign-in: two-factor has to be on for the account, read from the database; an authenticator app counts once its setup was finished; wrong codes count toward the account's lockout, which the browser sign-in shares, and a right one clears the count; an accepted backup code is spent. An unknown user and one without two-factor are both answered with `TWO_FACTOR_NOT_ENABLED`. The per-sign-in attempt cap of the browser flow belongs to its cookie, so a flow of your own caps its attempts itself.

  Packages: `entro-auth`

- 815d5e7: An `accountEvents` plugin tells another service when a session ends or an account is deleted. Each event is one signed POST (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`), so a backend that exchanged a token from here for a session of its own can end that session too. A delivery the receiver does not take is logged and never fails the request that caused it.

  Packages: `entro-auth`

- fc4cead: The `additionalEmails` plugin lets an account hold more verified addresses than the one it signs in with. An application that decided a claim by any address a person had proven could only check the one. An address is added by a code sent to it, belongs to one account at most, and is never read by sign-in, password reset or provider linking. `auth.api.listVerifiedEmails` returns an account's proven addresses for server code. When an account's sign-in address is verified, that address is taken off any other account that held it as an additional one.

  Packages: `entro-auth`

- 5fd850f: On every database adapter, the verification email for an email sign-up, or for a new social or SSO account, is now sent only after the account is saved, and `onExistingUserSignUp` runs after the sign-up request's database work completes. A sign-up that rolls back, or that MongoDB runs again after a write conflict, no longer sends an extra email or an email for an account that doesn't exist.
  
  Check your setup for two changes:
  
  - If `sendVerificationEmail` or `onExistingUserSignUp` throws during a sign-up, the sign-up now succeeds and the error is logged. Before, a callback that threw synchronously failed the sign-up and rolled it back. To reject a sign-up, use a `databaseHooks.user.create.before` hook.
  - If a `databaseHooks` `user` or `account` `after` hook throws during a sign-up, the request still fails, but the verification email is no longer sent. The user can request a new one.
  
  With `secondaryStorage` and `session.storeSessionInDatabase: true`, social, SSO, one-tap and oauth-proxy sign-ins now cache their session after the commit, as email sign-up already did. A failed cache write is logged instead of failing the sign-in. This doesn't apply when `session.preserveSessionInDatabase` is `true`, where a failed cache write still fails the sign-in.

  Packages: `entro-auth`

- c37eea6: With a server-side session store, generating two-factor backup codes now requires a session that is still active in the store, like the other sensitive routes, so sessions created from API keys with `enableSessionForAPIKeys` are refused.

  Packages: `entro-auth`

- 3e4a13c: The Captcha plugin can serve a hosted challenge page for native apps. With `challengePage: { siteKey }` on a Cloudflare Turnstile configuration, `GET /captcha/challenge` answers a page that runs the widget and hands its token to the web view showing it; `readCaptchaChallengeMessage`, `CAPTCHA_CHALLENGE_PATH`, `CAPTCHA_CHALLENGE_RESET_SCRIPT` and `CAPTCHA_RESPONSE_HEADER` are exported from `client/plugins` for the app's side. Until now an app without a browser had no way to answer a captcha the server asked for.

  Packages: `entro-auth`

- 2f5049b: Changing an account's email now needs a fresh session unless the current address confirms the change. `/change-email` without `sendChangeEmailConfirmation`, and `/email-otp/request-email-change` without `changeEmail.verifyCurrentEmail`, proved the change from the new address alone, so any live session, however old, could move the account to an address of its holder's choosing and reset the password from there. Those requests are now refused with `SESSION_NOT_FRESH` (403) when the session signed in longer ago than `session.freshAge`. Where the current address confirms, by link or by code, nothing changes.

  Packages: `entro-auth`

- d268e42: Plugins can now derive a separate encryption key for each value they encrypt with `deriveEncryptionKey(secret, purpose)` from `@entro314labs/entro-auth/crypto`, so a ciphertext made for one purpose cannot be decrypted as another. Pass the result as `key` to `symmetricEncrypt` and `symmetricDecrypt`. Rotated secret versions are kept.

  Packages: `entro-auth`

- 7404879: If you render the Sign in with Google button with `authClient.oneTap({ button })`, you can now set `button: { container, fedCM: true }` to open the browser's account chooser over the page instead of Google's popup window. With `autoSelect: true`, a returning user who is signed in to Google skips the chooser. This uses Google's FedCM button flow on Chrome 125+ on desktop and Chrome 128+ on Android; other browsers keep the popup. Existing prompt and button setups are unchanged.

  Packages: `entro-auth`

- 0ee5d4c: `/delete-user` now answers 403 `SESSION_NOT_FRESH` when no password is given and the session is not fresh. It answered 400 `SESSION_EXPIRED`, a code no other endpoint used for the same condition, so a client could not handle "sign in again first" in one place. A client that matched `SESSION_EXPIRED` on delete should match `SESSION_NOT_FRESH`. The `SESSION_EXPIRED` code stays defined, with its translations, but nothing in the library returns it any more.

  Packages: `entro-auth`

- ec0afde: When the same device code is approved and denied at the same time, for example from two open approval pages, only the first decision now takes effect, and the other request fails with `invalid_request` and "Device code already processed". Previously, both requests reported success and the later one replaced the first, so a denied device could still receive tokens.
  
  The `/device/approve` error type no longer lists `device_code_already_processed`. The server never returned that code; an already decided code has always returned `invalid_request`. TypeScript code that compares against `device_code_already_processed` must check `invalid_request` instead.

  Packages: `entro-auth`

- 034da07: If you wrote a custom `DeviceAuthorizationGrant`, rename `assertSessionRedemption` to `assertStandaloneUse`. It now also runs for `/device`, `/device/approve`, and `/device/deny`, and receives `use: "redeem"` or `use: "approve"`. `getVerificationContext`, `verificationOpenAPIProperties`, and the interface's second type parameter were removed, because `/device` no longer returns grant details. A grant that approves codes on its own pages can use the newly exported `findDeviceCodeByUserCode`, `assertDeviceCodePending`, `decideDeviceCode`, and `buildVerificationUris`. Apps that use `deviceAuthorization()` or `oauthDeviceAuthorization()` without a custom grant are unaffected.

  Packages: `entro-auth`

- 08dba6c: A custom device code issuer can now run its own last check before the code is spent, with the newly exported `prepareDeviceCodeRedemption`.
  
  It runs everything `redeemDeviceCode` does that can refuse a poll, then returns a `claim` function instead of claiming the code. Call `claim` once, after your check and before you issue anything. `redeemDeviceCode` behaves as before.

  Packages: `entro-auth`

- 8309b1d: Generic OAuth now checks the discovery document's `issuer` before using it, as RFC 8414 §3.3 requires. Without the new `issuer` option, `discoveryUrl` must be a well-known URL and the discovered issuer must be the one the URL is built from. Otherwise the provider is skipped and an error is logged.
  
  If your provider publishes discovery at another path, or under another name for the same issuer such as a tenant domain instead of the tenant ID, set `issuer` to the issuer identifier the provider documents. The discovered issuer must then equal it exactly. A discovery document without `issuer` now skips the provider even when `issuer` is set, so configure `authorizationUrl`, `tokenUrl`, and `userInfoUrl` for that provider instead of `discoveryUrl`.

  Packages: `entro-auth`

- 78666e1: Generic OAuth providers can request DPoP-bound tokens (RFC 9449) with the new `dpop: { keyPair }` option. Entro Auth then sends `dpop_jkt` with the authorization request, signs DPoP proofs for the code exchange, token refresh, pushed authorization requests, and userinfo request, and retries once when the provider asks for a nonce. For a stored token, such as in `/account-info`, the userinfo request uses DPoP first and retries once with `Bearer` if the provider answers `401`.

  Packages: `entro-auth`

- fa54cfd: Generic OAuth providers can now sign in through pushed authorization requests (RFC 9126). The new `pushedAuthorizationRequest` option defaults to `"auto"`, which pushes the request when discovery reports `require_pushed_authorization_requests`. Set it to `true` to always push, or to `false` to never push. The pushed request authenticates the client with the provider's token endpoint authentication, and the browser is sent to the authorization endpoint with only `client_id` and `request_uri` added. Set `pushedAuthorizationRequestUrl` for providers configured without discovery.

  Packages: `entro-auth`

- b460b45: The Gumroad OAuth helper now returns `undefined` for accounts without a name, matching its declared profile type. Profile mappings should handle a missing name.

  Packages: `entro-auth`

- d083bf2: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.

  Packages: `entro-auth`, `i18n`

- 47f8dd8: An invitation that ran out is listed as `"expired"`. `listInvitations` reported it as `"pending"` for ever, and `listUserInvitations` offered the invited person one they could no longer accept; that list now leaves it out. The status is worked out when the list is read and the stored status stays `"pending"`. `getFullOrganization` reports it the same way. `InvitationStatus` gains `"expired"`, so a `switch` over an invitation's status that had to be exhaustive needs the new case.

  Packages: `entro-auth`

- 0fd3417: The JWT plugin signs with ML-DSA (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, RFC 9964), a post-quantum signature, in `keyPairConfig` or `keyPairConfigs`. Its keys are published in the JWKS with `kty: "AKP"`, and an OAuth provider resource can pin its tokens to one with `signingAlgorithm`. It needs a runtime whose Web Crypto API supports ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); on any other the plugin refuses to start.

  Packages: `entro-auth`, `oauth-provider`

- 1c2aca3: `/link-social` now needs a fresh session. Linking a provider adds a way of signing in to the account, and until now any live session could start it, however long ago it signed in, while unlinking already wanted a fresh one. A session older than `session.freshAge` (one day by default) is refused with `SESSION_NOT_FRESH` (403); sign the user in again and retry. This includes a re-link that only asks an already linked provider for more scopes. `assertFreshSession` is exported from `@entro314labs/entro-auth/api` for endpoints that want the same check only some of the time.

  Packages: `entro-auth`

- b21625b: An account screen can now list where the account is signed in, and sign one of those places out, without handling session tokens. `GET /list-devices` (`authClient.listDevices()`) returns the account's active sessions by id, with `current`, `userAgent`, `ipAddress` and their dates, and no token, so it takes any live session where `/list-sessions` needs a fresh one. `/revoke-session` now takes `{ id }` as well as `{ token }`; an id is looked up among the caller's own sessions, so another account's id does nothing.

  Packages: `entro-auth`

- 6da60b5: **Breaking for custom One Tap callers:** `/one-tap/callback` now requires a single-use nonce from the new `POST /one-tap/nonce` endpoint, so each Google ID token signs in only once.
  
  If you sign in with `authClient.oneTap()`, there's nothing to change. The client fetches a nonce before each prompt and button render, passes it to Google, and sends it with the ID token. Button mode fetches a new nonce after each sign-in attempt and before the current one expires five minutes after it was issued.
  
  If you call `/one-tap/callback` or `auth.api.oneTapCallback` yourself, call `POST /one-tap/nonce` first, pass the returned `nonce` to `google.accounts.id.initialize({ nonce })`, and send it back as `nonce` in the callback body. Callbacks are now rejected in three cases, all of which were accepted before:
  
  - Without a `nonce`, with `400`.
  - With a nonce that is unknown, expired, or already used, with `400 INVALID_ID_TOKEN_NONCE`.
  - With a token whose `nonce` claim differs from the nonce, as an invalid ID token.
  
  The client's `nonce` option is now ignored and logs a warning, and a `nonce` in `additionalOptions` is no longer passed to Google. Remove both.

  Packages: `entro-auth`

- 2561853: `organization({ confirmSoleOwnerDeletion: true })` holds the deletion of an account that is an organization's only owner. Leaving, removal and demotion were refused for the last holder of the creator role, and deleting the account went round all three. With the option, `deleteUser` and its emailed link answer 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` with the organizations, until the person accepts each through `organization.acknowledgeSoleOwnerDeletion`. Off by default.

  Packages: `entro-auth`

- 6a172c4: The `outbox` plugin keeps work that follows something the library did until it is done. A hook that failed after the library's write left the two sides apart, and could not say so without failing a request that had succeeded. `auth.api.enqueueOutboxEvent` records an event under an idempotency key, a handler does the work after the response, a failure is retried with a growing wait, and `auth.api.deliverOutbox` runs the retries from a schedule. With it, `accountEvents` sends a refused delivery again under the same `webhook-id`. Events are delivered at least once and in no order; without a database a handler is called once and nothing is kept.

  Packages: `entro-auth`

- d62fa0c: Add `passkey({ secondFactor: true })`: a passkey of the account, such as a security key, can take the two-factor plugin's second step after a password. `authClient.passkey.verifySecondFactor()` takes it, and an account whose only second step is a passkey turns two-factor on in two calls: `twoFactor.enable({ method: "passkey" })` answers backup codes, and using the passkey while signed in is what turns it on. The sign-in answer carries `twoFactorBackupCodes`, so a client knows whether to offer a backup code. The last passkey of such an account cannot be deleted while nothing else can take the step. `passkey({ disableSignIn: true })` refuses sign in by passkey alone, for keys that are a second step and nothing else. With `secondFactor` on, a passkey sign in to an account that has two-factor on and a password must have verified its user (a PIN, a fingerprint or a face); a key that was only touched answers `USER_VERIFICATION_REQUIRED`. Registering a passkey with `createSession` from a request that is not signed in follows the same rule. Signed in, `passkey.verifySecondFactor()` answers `SETUP_NOT_STARTED` when there is no passkey setup to finish. Two setups started at the same moment do not both stand: the call whose setup is not the stored one answers `SETUP_ALREADY_STARTED`. Removing a passkey and finishing a passkey setup claim the account for the moment they take, so one happens at a time; a call that finds the account claimed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. A passkey whose delete the database does not confirm answers `PASSKEY_REMOVAL_PENDING` (503): its removal stays announced, it no longer counts as a passkey of the account, and the next change tries again.

  Packages: `entro-auth`, `passkey`

- 94c73d4: The Patreon OAuth helper now normalizes null names and images to missing values while preserving empty strings. Email can remain null or be omitted when email access is not granted.

  Packages: `entro-auth`

- de9fb2b: A phone number is now set only by verifying it: sign-up and sign-in routes reject a `phoneNumber` with `PHONE_NUMBER_CANNOT_BE_SET`, a number mapped from a social profile is dropped, and verifying a number stored unverified on another account requires that account's session, or the cookie from `requireVerification` sign-in, and otherwise returns `PHONE_NUMBER_PENDING_VERIFICATION`, while `updatePhoneNumber: true` moves such a number to the signed-in user. Phone sign-in with `requireVerification` now requires `sendOTP` and returns `SEND_OTP_NOT_IMPLEMENTED` without it.

  Packages: `entro-auth`

- de9fb2b: Phone password reset now works only for a phone number already verified on the account. `requestPasswordReset` no longer sends a code for an unverified number, and `resetPassword` returns `PHONE_NUMBER_PENDING_VERIFICATION` without changing the password.

  Packages: `entro-auth`

- ba6e6a0: Going back to a provider that is already linked no longer needs a fresh session. Asking for more scopes goes through `linkSocial`, which wants a session that signed in recently, so a person granting one more permission was sent to sign in again. For a provider the account already has exactly one link to, the request is let through and bound to that account: if the provider comes back with another account, or the account was unlinked meanwhile, the callback refuses with the new `account_does_not_match` and changes nothing. Linking a provider that is not linked, a second account of the same provider, and linking with an `idToken` need a fresh session as before.

  Packages: `entro-auth`

- d866bdd: A signed-in user can make their session fresh again without signing in a second time. `POST /renew-session` (`authClient.renewSession({ password })`) takes the account's password, and the email OTP plugin adds `POST /email-otp/renew-session` (`authClient.emailOtp.renewSession({ otp })`) for a sign-in code sent to the account's own address. Both give the session a new token and keep its id and expiry, so what was issued in it stays valid, and both are rate limited as sign-in is.

  Packages: `entro-auth`

- de9fb2b: With a server-side session store, passkey registration, device-code approval, two-factor enrollment, phone number changes, social account linking, and organization invitations now require a session that is still active in the store, even with cookie caching, so sessions created from API keys with `enableSessionForAPIKeys` are refused there. Social link callbacks also require the session that started the link, so direct `linkOAuthAccount` callers must pass it in OAuth state.

  Packages: `entro-auth`, `oauth-provider`, `passkey`

- 12eaee1: A `sessionHint` plugin keeps a cookie a page's script can read beside the session cookie, and `sessionHintClient` adds `authClient.hasSessionHint()`. A page that is the same for every visitor can ask for the session only where a browser was signed in, so a visitor who never signed in costs no `/get-session` request.

  Packages: `entro-auth`

- 97b231d: Turning two-factor on or off no longer ends what was issued in the session. `twoFactor.enable` when it takes effect at once, the first authenticator or sent code that finishes a setup, a passkey that finishes one, and `twoFactor.disable` now renew the session that asked: a new token, the same id and expiry. Before, they ended it and started another, which cut off OAuth access tokens issued in it. `session.update` database hooks fire there now in place of `session.create` and `session.delete`, and the session keeps its expiry. `renewSessionAfterChange` is exported from the two-factor plugin for plugins that change an account's second step.

  Packages: `entro-auth`, `passkey`

- a7aba17: Two-factor now holds back every way of signing in, not only a password. An account with two-factor on could be signed in to with an emailed code, a magic link, a social or SSO provider, One Tap, Sign-In with Ethereum or a phone code without the second step, so control of the mailbox or of a provider account with the same verified address was enough. Those are held back by default. A method that answers in JSON answers `twoFactorRedirect`; one that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address, which the page there has to act on. `twoFactor({ enforceOn: "credentials" })` keeps the earlier scope. An application that gated those paths itself should remove its gate or set that option.

  Packages: `entro-auth`

- 09e7c89: A second-factor code checked for a session that is already signed in now counts toward the account's lockout when it is wrong, and renews the session when it is right. `/two-factor/verify-totp`, `/two-factor/verify-otp` and `/two-factor/verify-backup-code` accepted such a request without counting failures, so a stolen session could guess the code with no limit but the rate limit. A right code from a signed-in session of an account with two-factor on now renews the session and answers with its new token, which gives such an account a step-up that does not need a second sign-in. It is the same session under a new token, so what was issued in it (an OAuth grant, for one) stays valid; the old token stops working, and a client that keeps the session token itself (a bearer token) must take the new one from the response.

  Packages: `entro-auth`

- d49d606: Make changes to one account's two-factor one at a time. `twoFactor.enable`, `twoFactor.disable`, `generateBackupCodes`, and `verifyTotp` and `verifyOtp` when they finish a setup or turn two-factor on, claim the account first, as removing a passkey and finishing a passkey setup do. A second request that arrives meanwhile answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. Two requests of the same person could otherwise start a setup over between another's proof and its turn-on, or finish one while two-factor was being turned off, and leave two-factor on over an app nobody proved. Signing in is not claimed. The error code moves from the passkey plugin to the two-factor plugin, with `withTwoFactorClaim`. A claim lasts 30 seconds, and a write that lands after its claim has run out changes nothing: whether two-factor is on is written with the claim checked by the write itself, writes to the two-factor row are guarded on what they were decided on, and a passkey's removal is announced in the claim so that the next holder finishes it before it counts any. A change that ran out of time answers `SECOND_FACTOR_CHANGE_TIMED_OUT` (409). A signed-in call takes the claim before it spends a sent code or a passkey challenge, so the same answer can be sent again. The claim is a new member of the user row, `twoFactorClaim`, taken by one guarded write, so it holds on every database, id strategy and storage setup. This is a schema change: run the migration, or regenerate your schema, before deploying, because every change to two-factor writes it. Taking and releasing it moves the user's `updatedAt`. An adapter without `incrementOne` gets the same through a guarded `updateMany`, which has to be one conditional write. A value in the member that is not a running claim is taken over, so nothing can hold an account for good.

  Packages: `entro-auth`, `passkey`

- 87ebae8: With `allowPasswordless`, managing two-factor without a password now needs a fresh session. An account with no password could turn two-factor on or off, read the authenticator's key (`/two-factor/get-totp-uri`) and replace its backup codes from any live session, however long ago it signed in. Where no password is asked for, a session older than `session.freshAge` is now refused with `SESSION_NOT_FRESH` (403). An account with two-factor on gets a fresh session by checking a code (`verifyTotp`, `verifyOtp`, `verifyBackupCode`); others sign in again. Accounts that have a password are unchanged.

  Packages: `entro-auth`

- f38925b: A sign-in held back for two-factor that answers with a redirect names the steps the account can take: `twoFactorMethods=totp,otp` beside `twoFactorRedirect=true`, the same list a JSON answer carries. The Expo client's `signIn.social` passes it on as `twoFactorMethods` in its data.

  Packages: `entro-auth`, `expo`

- d866bdd: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

  Packages: `entro-auth`, `i18n`

- fa926a3: Make `userId` unique in the `twoFactor` table: an account holds one two-factor row, so two setups started at the same moment cannot both be written. This is a schema change: a unique index named `twoFactor_userId_unique`. Run the migration (or regenerate your schema) to add it to an existing database; it fails if an account already holds two rows, which a concurrent `enable` could leave before, so delete the extra rows first. A new database no longer gets the plain `twoFactor_userId_idx` index; an existing one keeps it beside the new one. A database that has not been migrated behaves as before.

  Packages: `entro-auth`

- 1881632: Server code can read the user directory and provision an account through `auth.api`: `findUserById`, `findUserByEmail`, `findUsers`, `countUsers` and `findOrCreateUser`. They have no HTTP route. An application that only needed "list my users" or "the account under this address, made if missing" had to take the admin plugin or reach into `$context.internalAdapter`. `findOrCreateUser` survives two calls at once for the same new address, never marks the address verified, and passes on a refusal from `validateUserInfo`, a `user.create.before` hook or the waitlist.

  Packages: `entro-auth`

- bf1b716: Add the `waitlist` plugin: invitation-only sign-up with a list of the people who asked. `authClient.waitlist.join({ email })` adds an address to the list and answers the same for any address. `inviteToWaitlist` invites one, on the list or not, through your `sendInvitation`; with `listWaitlist` and `removeFromWaitlist` it is callable from server code through `auth.api`, and over HTTP for the users your `canManage` lets through. `authClient.waitlist.acceptInvitation({ token })` opens the invitation in the browser, which may then create an account for the invited address in any way your application offers; a client without cookies sends the token in the `x-invitation-token` header, and a provider sign-in started from a native app carries the invitation to its callback. Every other request that would create an account is refused with `INVITATION_REQUIRED`; the rule is held where a user is created, so it covers every way in. `signUp: "open"` lets anyone sign up while the list goes on working. It adds a `waitlist` table: run the migration or regenerate your schema.

  Packages: `entro-auth`

- bcfb8de: The Expo client has `getBearerToken()`: the stored session as the signed token the server's `bearer` plugin takes in an `Authorization` header (also with `requireSignature`), or `null` when signed out. An app whose own API takes `Authorization` no longer has to parse the string `getCookie()` returns, know both cookie names and decode the value.

  Packages: `expo`

- 38d2fa2: `signIn.social` in the Expo client reports a sign-in that was held back for two-factor: its data carries `twoFactorRedirect: true`, as a password sign-in's does, and the client keeps the cookie the second step is checked against. Before, the browser came back, nothing was stored that the app could read, and the person was left signed out with no prompt for a code.

  Packages: `expo`

- 36fa10e: The fetch client's exports carry Entro names: `betterFetch` is `entroFetch`, `BetterFetchError` is `EntroFetchError`, and the `BetterFetch*` types (`BetterFetchOption`, `BetterFetchPlugin`, `BetterFetchResponse`, `BetterFetch`) are `EntroFetch*`. Update imports from `@entro314labs/entro-auth-fetch`; the old names are gone.

  Packages: `fetch`

- 810dca5: The 23 locale packs translate every code the core and its plugins declare: the plugins in the main package, and passkey, API key and CIBA. That is 294 messages a language. They held the core's first 36 codes and those of two-factor and email OTP, so an organization, admin, phone number, username, passkey or API key error was answered in English. The SSO plugin's seven single-logout codes are in, and `SAML_ERROR_CODES` is exported from that package; its other errors carry no declared code and stay in English. The translations were not reviewed by native speakers.

  Packages: `i18n`, `sso`

- ab19279: The page's language reaches the server and the mail with one setting. `i18nClient({ locale })` sends the language the page is in with every request as `Accept-Language`, so the default `"header"` strategy follows the page where it followed the browser. `currentLocale()` returns the locale the plugin resolved for the request being handled, for a mail callback to write in the same language without working it out again.

  Packages: `i18n`

- 3f80727: The built-in locales translate the errors of the two-factor and email OTP plugins: a wrong or expired code, too many attempts, a locked account, and the two-factor setup refusals. They came back in English in all 23 languages, since the packs held core codes only.

  Packages: `i18n`

- ae0964f: Locale detection matches a tag with a region the same way in every strategy: the dictionary for the exact tag when there is one (`pt-BR`), otherwise the one for its language (`fr-CA` or `fr_CA` uses `fr`). The cookie, session and callback strategies used to match only an exact key, so a cookie holding `el-GR` found nothing, and the header strategy could never reach a dictionary keyed by a full tag.

  Packages: `i18n`

- 5fdf302: `accountSecurityHandlers` can delete the account. Name the `delete-account` section and the handlers gain `onDeleteAccount`, for the new delete section of the Iris UI `AccountSecurity` block. Where the server holds the deletion of an organization's only owner, the first call answers the organizations; the block asks, and the second call records the acknowledgement and deletes. `onAccountDeleted` is called once the account is gone, and `deletedCallbackURL` is where an emailed confirmation link lands. The contract gains `DeleteAccountResult` and `OwnedOrganization`.

  Packages: `iris`

- 5f2ec6c: Add `@entro314labs/entro-auth-iris`, the handlers that run the Iris UI auth blocks on an Entro Auth client. `signInHandlers(client, { methods })` returns the props of the `SignIn` block, and of the full-page `LoginCentered`, for the methods you name: emailed code, password (by email or username, with the reset email and the two-factor step), sign-in link, passkey and single sign-on. `signUpHandlers(client, options)` returns the props of the `SignupForm` block: create the account, confirm its address by link or by code, and single sign-on. `resetPasswordHandlers(client, token)` returns the props of the `ResetPassword` block, the page the reset email opens. `loadAccountProfile` and `accountProfileHandlers` back the `AccountProfile` block (name, address). `loadAccountSecurity` and `accountSecurityHandlers` load and change what the `AccountSecurity` block shows: password, two-factor (by authenticator app, or by passkey with `twoFactorMethods`), passkeys, sessions and connected accounts. `loadOrganizationMembers` and `organizationMembersHandlers` do the same for the `OrganizationMembers` block: members, roles and invitations. `loadOrganizations` and `organizationSwitcherHandlers` back the `OrganizationSwitcher`, and `accountProfileHandlers` takes `uploadPhoto` to change and remove the photo.

  Packages: `iris`

- 6c4b6a5: The Iris `AccountSecurity` handlers can ask "is it you?" with a code sent to the account's own address. Set `emailCode` in the options (the server needs the `emailOTP` plugin, the client `emailOTPClient`): `loadAccountSecurity` then lists `"email-code"` among `identityWays`, and `accountSecurityHandlers` adds `onSendIdentityCode`. It is the way an account without a password has, one made through a provider or with a passkey; such an account could only be shown the refusal before. Refresh your copy of the `AccountSecurity` block and of `lib/auth-flow` from Iris UI when you take this release, also if you do not set `emailCode`: `IdentityWay` has a member an older copy does not know, so the data of `loadAccountSecurity` no longer typechecks against it.

  Packages: `iris`

- 23c32c9: The Iris UI `AccountSecurity` block can answer `SESSION_NOT_FRESH` in place. A change the server refuses because the session signed in too long ago (connecting a provider, adding a passkey) now throws an `Error` named `IdentityRequired`; `loadAccountSecurity` answers `identityWays` (the password, or with two-factor on a passkey, the authenticator's code and a backup code) and `accountSecurityHandlers` answers `onConfirmIdentity`, which renews the session. With a copy of the block that has the two props, it asks "is it you?" in a dialog and makes the change again.
  
  Passing `onSessionNotFresh` keeps what happened before: it is called, the error keeps its plain name and the block does not ask. `loadAccountSecurity` now always answers `identityWays`, and reads the account's linked accounts for it when two-factor is off. The client needs `renewSession`, which every Entro Auth client has.

  Packages: `iris`

- a40a3b2: `signUpHandlers` takes `credential: "passkey"`, for an account that has a passkey and no password. The form's details send a sign-in code, the code signs in, which creates the account, and the new `onCreatePasskey` adds a passkey from the last step of the Iris UI `SignupForm` block (its `credential="passkey"`). It needs `emailOTPClient` and `passkeyClient`. An address that already has an account is signed into it, and where that account has two-factor on, the code step says to sign in.

  Packages: `iris`

- 23c32c9: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`: where the browser lands when a provider refuses the sign-in or the connection, with the reason in `error`. They passed `callbackURL` only, so a refusal such as `PROVIDER_NOT_LINKED` or `email_does_not_match` landed on the server's own English error page.

  Packages: `iris`

- 917e0a7: The sign-in handlers offer the second step for every way in. `onSecondFactor` and `onSendSecondFactor` came only with the `password` method, so a sign in by emailed code to an account with two-factor on was answered with a second step the block had no handler for. `secondFactorFromRedirect(address)` reads the mark a provider or sign-in link returns with when the account owes a second step, and answers what a handler would have.

  Packages: `iris`

- 4516470: The account security block keeps working after the session is a day old. Its `sessions` section read `/list-sessions`, which needs a fresh session, so `loadAccountSecurity` failed for a session past `session.freshAge`, and it put every session's token on the page. It now reads `/list-devices` and revokes by id: no token leaves the server, and a session of any age can load the page. The server needs this release of Entro Auth for those two endpoints.
  
  `accountSecurityHandlers` and `accountProfileHandlers` take `onSessionNotFresh`, called when the server refuses a change with `SESSION_NOT_FRESH` (connecting a provider, adding a passkey, changing the address), so the page can send the person to sign in again. The handler still throws the server's message for the block to show.

  Packages: `iris`

- 492dac5: Add `waitlistHandlers(client)`, the props that connect the Iris UI `Waitlist` block to the `waitlist` plugin, and `openInvitation(client, token)`, which opens an invitation on the page its link leads to and answers the invited address for `SignupForm`'s new `email` prop. The guide also shows passing what `secondFactorFromRedirect` answers to the `SignIn` block as `resume`, to finish a sign-in that came back held for the second step.

  Packages: `iris`

- 7ffeffb: `oauthProviderResourceClient` now defaults `verifyOptions.typ` to `at+jwt` when it checks a JWT's signature, and `requireMcpAuth` requires it during signature verification, so both reject other JWTs, such as session JWTs signed with the same keys, with `401 invalid_token` (RFC 9068 §4). Before, such a JWT passed when its signature, `iss`, and `aud` matched.
  
  **Breaking:** a JWT without `typ: at+jwt` that passed signature verification now fails. Tokens the OAuth provider issues already carry it. To accept another issuer's tokens in the resource client, pass that issuer's value as `verifyOptions.typ`; for `requireMcpAuth`, verify such tokens with `verifyAccessTokenRequest` from `@entro314labs/entro-auth/oauth2`, which checks `typ` only when you pass it.

  Packages: `mcp`, `oauth-provider`

- 59ac3db: `requireMcpAuth` without an `issuer` option now expects the OAuth provider's issuer, which follows a custom `jwt.issuer`. Before, it expected the base URL, so with a custom `jwt.issuer` it rejected every token unless you passed `issuer`. When it reads this server's records or keys in-process, the default also accepts the issuer as configured, which tokens issued by earlier versions carry. When it checks a signature against keys fetched from a URL (`jwksUrl`, or the JWT plugin's `jwks.remoteUrl` with no OAuth provider in the same process), it expects the discovery issuer alone, as RFC 9068 requires an exact match. An `issuer` you pass is still the only value accepted.

  Packages: `mcp`

- 249a88d: When the OAuth provider runs in the same process, `requireMcpAuth` now checks access tokens against its records instead of verifying JWT signatures alone. It accepts opaque access tokens, and it rejects an opaque token that was revoked, whose session ended, or whose client is disabled on the next request. A JWT access token is rejected once revoked only with `revocableJwtAccessTokens: true`; one whose session ended or whose client is disabled is rejected on the next request.
  
  The claims passed to the handler carry the `sub` the token carries. For a pairwise client's opaque token, that is its pairwise subject, as at `/oauth2/introspect`. An unrecognized token's challenge now says `error_description="token inactive"`. To keep verifying JWT signatures alone, set `jwksUrl`.

  Packages: `mcp`

- ff28aba: `mcp()` takes `resourceMetadata` to describe the server in its protected resource metadata document: `resource_name`, `resource_documentation`, `resource_policy_uri` and `resource_tos_uri`. The document the plugin serves had no way to carry them. The fields a client acts on (`resource`, `authorization_servers`, scopes and token rules) still come from the rest of the configuration.

  Packages: `mcp`

- fd9c4e3: `requireMcpAuth` passes the handler the `sub` the access token carries, as in 1.7, instead of the internal user ID that 1.8.0-beta.10 passed. For a client with `subject_type: "pairwise"`, an opaque token's `sub` is now its pairwise subject, as at `/oauth2/introspect`, and a JWT's `sub` is the pairwise subject when the provider sets `accessTokenSubject: "pairwise"`. Other tokens keep the user ID.
  
  **Breaking for 1.8.0-beta.10 users:** beta.10 passed the user ID even for pairwise tokens. An MCP handler that looks users up by `sub` for pairwise clients must now map the pairwise subject itself, or keep those clients on `subject_type: "public"`.

  Packages: `mcp`

- 5ce42f9: JWT access tokens can now use a different signing algorithm or key from ID tokens with `resourceDefaults: { signingAlgorithm, signingKeyId }`. Setting either signing field on a requested resource overrides both defaults. An unsupported default algorithm, or signing defaults together with `disableJwtPlugin`, fails at startup.

  Packages: `oauth-provider`

- a34ad8c: The OAuth provider can issue and accept Identity Assertion JWT Authorization Grants (ID-JAGs), the grant behind MCP's Enterprise-Managed Authorization and Cross-App Access, so an enterprise identity provider can decide which apps a signed-in user's client gets access tokens for, without a browser redirect.
  
  - Issuing: `oauthTokenExchange({ idJag: { audiences } })` trades an ID token the provider issued to a confidential client for a short-lived ID-JAG (`typ: oauth-id-jag+jwt`, five minutes by default, signed with the JWT plugin's keys) through token exchange with `requested_token_type=urn:ietf:params:oauth:token-type:id-jag`. `allowIssuance` approves or denies per client, user, audience, resource and scope, and `clientIds` maps each client to its ID at the target authorization server. Discovery lists the token type in `identity_chaining_requested_token_types_supported`.
  - Accepting: `oauthIdentityAssertionGrant({ trustedIssuers })` serves the JWT bearer grant (`urn:ietf:params:oauth:grant-type:jwt-bearer`) for ID-JAGs only. It checks the issuer, signature, `typ`, `aud`, lifetime, single use of `jti` and that `client_id` is the authenticated client, finds the user through the account linked to the issuer, or by email with `trustEmail`, and issues an access token without a refresh token. Discovery lists the grant type and `authorization_grant_profiles_supported`.
  
  Both are off by default. `OAuthTokenResponse.token_type` can now be `"N_A"`.

  Packages: `oauth-provider`

- b8a1a4f: `oauthProviderResourceClient(auth)` now checks access tokens against the provider's records when `auth` runs the OAuth provider in the same process with a static `baseURL`. Routes outside the auth router's `basePath` can then verify opaque tokens without `remoteVerify` credentials, and the client rejects revoked opaque tokens, checks JWT revocation when `revocableJwtAccessTokens` is enabled, and treats tokens of an ended session, a disabled client, or a deleted resource as inactive. Setting `jwksUrl`, `jwks.remoteUrl` in the JWT plugin, or `remoteVerify` keeps the corresponding verification mode.
  
  **Breaking:** this changes the long-standing contract of `verifyAccessTokenRequest` and `verifyBearerToken` on a resource client created with `auth`. The result is now the token's RFC 7662 introspection response, which adds `active`, `client_id`, and `token_type`; a JWT keeps the `sub` it carries, and an opaque token from a pairwise client gets its pairwise `sub`. JWTs that passed by signature now fail when their session, client, or resource is gone. DPoP proofs use the provider's shared replay store, and DPoP nonces are required when the provider's `dpop.nonce.required` is `true`. Each verification reads the database. To keep signature-only checks, pass `jwksUrl` (for example `${baseURL}/jwks`): the keys are then fetched over HTTP rather than read in-process, opaque tokens are rejected, and only the normalized discovery issuer is accepted unless you pass both issuer forms in `verifyOptions.issuer`. Pass `dpop: { nonce: { required: false } }` to keep a route without nonces.

  Packages: `oauth-provider`

- 20176ed: Each actor in a delegated token's `act` now carries `sub_profile`: `"service"` for a client and `"user"` for a user. A pairwise client sees a service's client ID in `act`, even after that client is deleted. `may_act` can require an actor's kind with `sub_profile`, and `actorClaims` can no longer set it. A grant extension that passes `act` to `issueTokens` must set `sub_profile: "service"` on client actors, or pairwise clients see those client IDs as pairwise values. Tokens delegated before this release have no `sub_profile`, so pairwise clients see their service actors as pairwise values.

  Packages: `oauth-provider`

- 4913d04: `adminUpdateOAuthClient` can now grant or take back RP-initiated logout on any client by sending only `enable_end_session`, including anonymous registrations and Client ID Metadata Document clients, which have no owner. Before, changing it required owning the client, so the only way to revoke logout from those clients was a direct database write. Such a call, like a cross-owner `client_credentials_scopes` change, leaves the client's other metadata as stored and no longer re-validates it, so it works on metadata document clients whose redirect URIs only their own registration rules allow. A grant still checks the client's stored `post_logout_redirect_uris` against its `redirect_uris`, and its `client_id` origin for a metadata document client, and fails with `invalid_client_metadata` if one is on another origin. When `clientPrivileges` is set, it must return `true` for `update`; `false` or `undefined` denies the call. A call that also sets `client_credentials_scopes` needs it to return `true` for `configure-client-credentials-scopes`, and without `clientPrivileges` that action is always denied. A call that also changes other fields on a client you do not own still fails with 401, and its `error_description` now names the fields you can change.

  Packages: `oauth-provider`

- 82b3c47: A form-encoded POST to `/oauth2/authorize` now follows the same repeated-parameter rules as a GET request. A standard parameter sent more than once, such as `state=a&state=b`, returns `invalid_request` with "state must not appear more than once". Before, the provider used the last value and could issue a code. A repeated `resource` now keeps every value instead of only the last one. A repeated custom parameter, such as `organization`, reaches `postLogin.consentReferenceId` and the signed `oauth_query` with every value. Clients that send each standard parameter once are unaffected.

  Packages: `oauth-provider`

- e8bec54: Back-channel logout no longer sends a Logout Token to a `backchannel_logout_uri` whose host name resolves to a loopback, private, link-local, cloud-metadata, or other non-public address. Registration only checked the host name as written, so a public-looking name with an internal DNS record passed. Before each delivery, the provider resolves the host name, and if the lookup fails or any address is not public, it skips that client, logs `back-channel logout to client <id> skipped: backchannel_logout_uri ...`, and still revokes the session's access tokens and its refresh tokens that were not issued with `offline_access`. The DNS check runs only on runtimes where `node:dns` resolves names. Elsewhere, only the host name check applies.
  
  If a relying party sits on an internal network and its public-looking name resolves to a private address, list its origin in `trustedOrigins` to keep delivering to it. Search your logs for the warning above to find the clients that stopped receiving tokens. An origin in `trustedOrigins` skips only the DNS check, and a loopback or private IP literal or a name such as `localhost` is still rejected. Delivery reads the origins configured at initialization, so an origin that only a request-dependent `trustedOrigins` callback or the request's Host header supplies does not count.
  
  Clients choose their own `backchannel_logout_uri`. A pattern such as `https://*.example.com` in `trustedOrigins`, which other features may already use, skips the DNS check for every client whose URI matches it. List exact origins.

  Packages: `oauth-provider`

- f3e2877: A `clientAuthentication` strategy now receives `acceptedAudiences`, the client assertion audiences the provider accepts under `assertionAudience`. Pass it to `consumeClientAssertion`, which now takes `acceptedAudiences` and applies the same audience rule as the built-in `private_key_jwt` method.
  
  The `expectedAudience` strategy input and the `expectedAudience` parameter of `consumeClientAssertion` are deprecated. `consumeClientAssertion` treats an `expectedAudience` as the endpoint it names and applies `assertionAudience`, so under the default it accepts only the issuer. A strategy that compares `aud` with `expectedAudience` itself still accepts the endpoint URL, so move it to `acceptedAudiences`.

  Packages: `oauth-provider`

- f3e2877: Client assertions, such as `private_key_jwt` assertions, must now name the provider's issuer as their only `aud` value, as RFC 10070 §4 and §5 require. This applies at the token, introspection, revocation, PAR, and plugin endpoints that authenticate a client. A client that signs for the token endpoint URL, the PAR endpoint URL, or another endpoint URL now gets `invalid_client`. So does an `aud` list that names the issuer and another value. Before, the URL of the endpoint called, the issuer, or at PAR the token endpoint URL was accepted, which left clients open to audience injection.
  
  To keep accepting clients that still sign for an endpoint URL while you update them, set `assertionAudience: "issuer-or-endpoint"`. This transitional setting restores the previous behavior and its weaker protection. `POST /oauth2/client/rotate-keys` still accepts only its own URL.

  Packages: `oauth-provider`

- d55aaa4: A `client_credentials` token is now bound to the `confirmation` a `clientAuthentication` strategy returns, such as an mTLS certificate thumbprint. Before, the grant ignored it and issued an unbound token, unless the request also carried a DPoP proof. The token's `cnf` now holds that confirmation, and introspection returns it.
  
  When the strategy returns a DPoP key (`jkt`), the token type is now `DPoP`. The client must then send a DPoP proof with each request to a protected resource. Strategies that return no confirmation are unaffected.
  
  A confirmation that is not a DPoP key, such as a certificate thumbprint, no longer replaces a required DPoP binding in any grant, including extension grants. When the client is registered with `dpop_bound_access_tokens: true`, or a resource sets `dpopBoundAccessTokensRequired: true`, such an issuance now fails with `invalid_dpop_proof` instead of returning a token without a DPoP binding. `provider.resolveConfirmation()` applies the same rule, so the device code and CIBA grants reject it before they consume the code.

  Packages: `oauth-provider`

- 39235e1: `postLogin.consentReferenceId` and the `shouldRedirect` hooks of `signup`, `selectAccount`, and `postLogin` now receive `query`, the validated authorization request. Hooks can read parameters the client adds, such as the `organization` a consent is for, and every requested `resource`.
  
  Your consent page can send the organization the user picked as `reference_id` to `/oauth2/consent`, and `consentReferenceId` receives it as `consent.referenceId` to verify. Accepting with `reference_id` fails with `invalid_request` when `postLogin.consentReferenceId` is not configured; a denial ignores it. `consentReferenceId` now runs once per acceptance instead of twice.

  Packages: `oauth-provider`

- 034da07: If you use `oauthDeviceAuthorization()`, users now approve OAuth device codes on the provider's sign-in, account selection, post-login, and consent pages, the same as an authorization request. Your device verification page sends the browser to `/oauth2/authorize?user_code=<code>`. The consent page always opens for a device and receives `user_code` to display, and afterwards the user returns to your verification page with `status=approved` or `status=denied`, or with `error` and `error_description` when the code is unknown, expired, or already used. Device tokens and their refreshes now carry the `referenceId` from `postLogin.consentReferenceId` and the user's authentication time, and each approval records a consent.
  
  Previously, approval pages called `/device/approve` or `/device/deny` directly, which skipped post-login selection and consent. Those endpoints and `/device` now refuse OAuth device codes with `invalid_request` and name the URL to use, so update your approval page before upgrading. Standalone `deviceAuthorization()` setups are unaffected.
  
  `oauthDeviceAuthorization()` adds optional `referenceId` and `authTime` columns to the `deviceCode` table. Apply them before deploying: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `oauth-provider`

- be51a39: `DPoP` challenges from `createResourceServerChallenge`, `verifyResourceRequest`, and the MCP handlers now carry `resource_metadata`, the URL of the protected resource metadata, as `Bearer` challenges already do (RFC 9728 §5.1). As with `Bearer` challenges, `createResourceServerChallenge` needs a `resourceMetadataMappings` entry for a resource identifier that is not a URL, such as a `urn:`. `verifyResourceRequest` leaves `resource_metadata` out when it has no `audience`, or when `audience` is not a URL.
  
  A request without a token, or with an unsupported `Authorization` scheme, now gets a `Bearer` and a `DPoP` challenge from `createResourceServerChallenge`, as `verifyResourceRequest` already sends. Before, it got only `Bearer`.

  Packages: `oauth-provider`

- 7219b6b: A token request that sends an unused authorization code or device code with an already-used DPoP proof no longer uses up the code. The request still fails with `invalid_dpop_proof`, and the client can retry with a fresh proof. When two requests redeem the same authorization code with the same proof at once, the one that does not get tokens now fails with `invalid_dpop_proof` instead of `invalid_grant`.

  Packages: `oauth-provider`

- 2124c93: Plugin endpoints and before hooks on the auth server can send the token endpoint's DPoP nonce challenge before they stage state. Call `challengeDpopNonce()` on `getOAuthProviderApi(ctx, opts)`. It checks only the proof's nonce, so the request must still verify the proof. Custom `OAuthProviderApi` implementations must add the method.

  Packages: `oauth-provider`

- f85e180: Plugin endpoints on the auth server can verify DPoP proofs with the token endpoint's rules, including server-provided nonces. Call `verifyDpopProof()` or `issueDpopNonce()` on `getOAuthProviderApi(ctx, opts)`. When you call `issueTokens` or `resolveConfirmation` without a `confirmation`, let that method verify the proof. A proof on an `auth.api` call without an HTTP request fails. Custom `OAuthProviderApi` implementations must add both methods.

  Packages: `oauth-provider`

- 1bdad2f: Plugin endpoints served by the auth server can now verify an access token request in-process with `verifyResourceRequest` on the provider API. It accepts JWT and opaque access tokens, rejects revoked opaque tokens and tokens whose session has ended, enforces DPoP binding and nonces, and checks the `audience` and `scopes` you pass. When it rejects the token or request, it throws a ready-to-send 401 or 403 with the matching `WWW-Authenticate` challenge. Other errors, such as a storage failure, are rethrown unchanged.
  
  ```ts
  const provider = getOAuthProviderApi(ctx, ctx.context.getPlugin("oauth-provider")!.options);
  const claims = await provider.verifyResourceRequest({
    audience: "https://auth.example.com/api/auth/reports",
    scopes: ["read:reports"],
  });
  ```
  
  `requireActiveAccessToken` only checks that a token is active and does not verify a DPoP proof, so prefer `verifyResourceRequest` for protected endpoints.

  Packages: `oauth-provider`

- 92ec221: Apps with protected dynamic client registration can now give a machine client its `client_credentials` scopes at registration. Return `clientCredentialsScopes` from `validateInitialAccessToken` alongside `referenceId`, and the client registers with that scope ceiling. Before, an administrator had to assign it afterwards through `adminUpdateOAuthClient`. Registration fails if a scope is one the provider does not offer, or if the client is public or does not register the `client_credentials` grant. Apps that don't return the field see no change.

  Packages: `oauth-provider`

- ef8cf42: A session that was revoked in the session store can no longer approve or deny an interaction request, such as a CIBA request or an OAuth device code, while `session.cookieCache` still serves it. The user is sent to the request's error page and the request stays pending. The provider now confirms the session in the store before it calls an interaction request handler's `approve` or `deny`, so handlers don't need their own check. Requests from active sessions are unchanged.

  Packages: `oauth-provider`

- 20176ed: Token exchange now denies a subject token whose `may_act` has neither `sub` nor `client_id`, with `invalid_request` and the description "the subject token's may_act names no actor". Such a `may_act` used to allow any actor. Examples are `{ iss }` alone, or `{ sub, iss }` signed while `sub` was undefined.

  Packages: `oauth-provider`

- 77d3d68: The OAuth provider now accepts a JWT as an access token only when its header has `typ: at+jwt` (RFC 9068 §4). Introspection, revocation, UserInfo, token exchange, and `verifyResourceRequest` apply the check. Previously, the provider could accept another JWT it signed if that token had `azp` and met the other access token checks. `requireMcpAuth` rejects such a JWT as well when it checks tokens through the provider in the same process, which is the default when `jwksUrl` is not set.
  
  **Breaking for custom signers:** a custom `jwt.sign` in the JWT plugin must apply its `header` argument, which carries `typ: at+jwt`. The provider rejects access tokens from a signer that drops it. The provider logs a warning at startup when `jwt.sign` is set.

  Packages: `oauth-provider`

- 5c0d511: When an authorization request omits `scope`, its default scopes now come from the intersection of the client's registered scopes and `clientRegistrationDefaultScopes`. Scopes listed only in `clientRegistrationAllowedScopes` must be requested explicitly. If you leave the default scopes unset, the client keeps its previous defaults.
  
  With `requireOpenId: true`, omitting `scope` still returns `invalid_scope` before the provider applies defaults. Otherwise, a default list without `openid` makes the request plain OAuth, and an empty list grants no scopes. A request that also sends `claims` needs `openid` and fails with `invalid_request` if the defaults leave it out.

  Packages: `oauth-provider`

- 08dba6c: The new `beforeTokenIssuance` option lets you refuse tokens for any grant after the grant is validated and before any token is stored.
  
  It runs once per token issuance for the authorization code, refresh token, and client credentials grants, and for every extension grant that calls `issueTokens`, including device code, CIBA, and token exchange. A refresh replayed within `refreshTokenReuseInterval` and a reused authorization code return before it runs. It receives the client, user, scopes, resources, `acr`, `amr`, `act`, authorization details, the DPoP `confirmation` the tokens will be bound to, the `grantId`, and the grant's stored request: `verificationValue` for an authorization code, or the `grantRequest` an extension grant passes to `issueTokens`. Throw an `APIError` with an OAuth error, usually `invalid_grant`, to refuse; the token endpoint returns it unchanged. A refused refresh does not rotate the refresh token, and a refused device code or CIBA request stays approved for another poll. An authorization code is already used up when the hook runs. A provider extension can set its own `beforeTokenIssuance`, which runs before the option's.
  
  A grant with a one-time credential passes `consumeCredential` to `issueTokens`, and the provider consumes the credential only after `beforeTokenIssuance` accepts, so a refusal leaves it for another attempt.

  Packages: `oauth-provider`

- 3474817: Redeeming an authorization code now needs a stored consent that still covers the code's scopes, resources, and UserInfo claims. Before, a code stayed valid for its lifetime after the user deleted or narrowed the consent it was issued under. A redemption after that fails with `invalid_grant`. A consent given again for the same client, consent reference, and access makes the code valid again. Codes of a client with `skip_consent` are not checked.

  Packages: `oauth-provider`

- 5833a83: Reusing an authorization code now revokes the refresh tokens and opaque access tokens issued from it only when the reuse comes from the client the code was issued to: the request must carry that client's `client_id` (with its credentials, for a confidential client) and, for a code issued with PKCE, the matching `code_verifier`. Public clients always use PKCE, so their codes always need the `code_verifier`. JWT access tokens stay valid until they expire. Before, any second request with the code revoked those tokens, so someone holding a leaked public-client code could revoke the client's tokens without its `code_verifier`. Every reuse is still rejected. A confidential client that reuses a PKCE code with its secret but without the `code_verifier` no longer revokes its tokens.
  
  The provider remembers a redeemed code for the longer of `accessTokenExpiresIn` and `refreshTokenExpiresIn` after redemption (30 days by default), and each refresh-token rotation extends that record. A reuse during that time revokes the tokens even after the code itself has expired.

  Packages: `oauth-provider`

- 5a70b57: Accepting the consent page now adds to the user's stored consent for the client and consent reference instead of replacing it. Before, a later approval for fewer scopes, another resource, or other UserInfo claims dropped what the user had approved earlier. Only a scope or claim that the consent page offered and the user declined is removed, and `updateOAuthConsent` still narrows a consent. Existing consents need no migration and grow from their next approval.
  
  **Breaking:** the consent page shows less often, `prompt=none` gets a code instead of `consent_required` for access the user approved earlier, and `getOAuthConsent` and `getOAuthConsents` return everything the user approved and did not take back, not only the last approval. An acceptance or `updateOAuthConsent` that keeps losing to other writes of the same consent fails with `503 temporarily_unavailable`, and can be retried.

  Packages: `oauth-provider`

- 7db5d57: Deleting a consent now revokes the access and refresh tokens issued under it. Before, a client kept its tokens after the user removed the consent, and a refresh token renewed itself indefinitely. The revocation covers the consent's user, client, and reference, so the same user's tokens for the client under another reference stay valid, and it stops a refresh that is still issuing tokens, for a refresh token issued or refreshed since 1.8. JWT access tokens are revoked only with `revocableJwtAccessTokens`, and only when the grant has a refresh token. If the revocation fails, the consent stays so the user can delete it again.

  Packages: `oauth-provider`

- cd404a0: With `oauthDeviceAuthorization()` and an `authenticationContext` resolver, ID tokens from the device code grant now carry the `acr` and `amr` that `resolve` returns when the user approves the device code, and refreshed ID tokens keep them. Previously device-issued ID tokens always reported `acr: "0"` and no `amr`. Setups without `oauthDeviceAuthorization()` are unaffected.
  
  This adds optional `acr` and `amr` columns to the `deviceCode` table when `oauthDeviceAuthorization()` is enabled. Apply them before deploying: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `oauth-provider`

- d400387: Redeeming an approved device code now needs a stored consent that still covers the scopes and resources the user approved. Before, a device approved before the user deleted or narrowed that consent could still get tokens until the code expired; it now gets `invalid_grant`. If the user approves the same access again for the client and consent reference, the code is valid again. Device codes of a client with `skip_consent` are not checked.

  Packages: `oauth-provider`

- 8c353a9: Provider extensions can add fields to the token response with `tokenResponseFields`, without the app wiring `customTokenResponseFields`.
  
  A companion plugin can now return its own field with the tokens, such as a session handle for a later request. The callback receives the same input as `beforeTokenIssuance` and runs after it, for every grant, before any token is stored. The nine fields the provider owns, including `access_token`, `scope`, `issued_token_type`, and `authorization_details`, are left out with a warning. When two extensions add the same field, the first one registered keeps it, and the `customTokenResponseFields` option overrides both.

  Packages: `oauth-provider`

- 728ca38: Claim callbacks and `customTokenResponseFields` now receive `grantId`, which identifies one authorization and stays the same across refresh-token rotation.
  
  Two sign-ins under one stored consent share a `referenceId`, so apps that keep per-authorization state, such as data released once, could not tell them apart. `customAccessTokenClaims`, `customIdTokenClaims`, `customTokenResponseFields`, and the `extensions[].claims` contributors receive the same `grantId` at issuance, and opaque-token introspection passes it again when it re-derives access-token claims. `customUserInfoClaims` and the UserInfo contributor receive the presented access token's `grantId`; a JWT access token carries one only when `revocableJwtAccessTokens` is on. Issuances with no authorization code and no refresh token, such as client credentials, receive `undefined`.

  Packages: `oauth-provider`

- 53d1bce: Revoking a grant now also stops a token request for that grant that is still issuing tokens. This covers reusing an authorization code while its first redemption is in progress, and reusing or revoking a refresh token while the grant is being refreshed. The in-flight request fails with `invalid_grant` and deletes the tokens it stored, where before its refresh token could survive the revocation.
  
  When the client a code was issued to sends two overlapping redemptions of it, and both pass the client, PKCE, and DPoP proof checks, the second is a reuse and revokes the grant. The first now fails too, unless it finished issuing before the revocation started. In that case, the revocation revokes its tokens as for any reuse: its refresh tokens and opaque access tokens are deleted, and its JWT access tokens stay valid until they expire unless `revocableJwtAccessTokens` is on.
  
  Every setup now writes one verification row for each revoked grant, which `databaseHooks.verification` sees, and each code redemption and refresh reads it. Before, these rows were written only with `revocableJwtAccessTokens`. The check needs a verification store that reads its own writes, so a lagging read replica can let an in-flight request keep its tokens.

  Packages: `oauth-provider`

- f1f3756: Extension grants can now pass `idToken: false` to `issueTokens` to skip the ID token while keeping the `openid` scope.
  
  Before, `issueTokens` always signed an ID token when the scopes included `openid`, which blocked grants that keep `openid` for UserInfo but have no sign-in for an ID token to describe. With `idToken: false`, the response has no `id_token` and no ID token claim callback runs. It also has no refresh token, even with `offline_access`, because a refresh would issue an ID token. Passing `idTokenClaims` or `refreshToken` with `idToken: false` throws. The authorization code, refresh token, and CIBA grants still issue an ID token for `openid`.

  Packages: `oauth-provider`

- 0ec5476: By default, UserInfo now leaves out the `name` and `picture` claims when the user's name or image is an empty string, instead of returning `""`. OpenID Connect Core §5.3.2 says a claim that is not returned should be omitted, so a client that reads `name: ""` now sees the key absent. Whitespace-only values and the `email` claims are unchanged. A `customUserInfoClaims` callback can still supply either claim, including an empty string.

  Packages: `oauth-provider`

- 4dcff54: A password reset now revokes the access and refresh tokens stored for the user, including `offline_access` grants that no session holds. Before, an offline grant created during a compromise kept working after the reset. It applies when `emailAndPassword.revokeSessionsOnPasswordReset` is on, to `/reset-password` and the email OTP and phone number reset endpoints, and for a user with no live session. A client that refreshes afterwards gets `invalid_grant`. With `revocableJwtAccessTokens`, the JWT access tokens of grants that have a stored refresh token or opaque access token are revoked too. A JWT issued without a refresh token stays valid until it expires, and a resource server that verifies JWTs locally does not see the revocation. Signing out and revoking all sessions still keep `offline_access` grants. Set `revokeGrantsOnPasswordReset: false` to keep a user's tokens across a reset.

  Packages: `oauth-provider`

- 0a0101b: `provider.authenticateClient()` accepts a `clientId` option for plugin endpoints whose follow-up requests can leave out `client_id`, because state the endpoint stored already names the client. Such a request is authenticated as that client, and a request that names another client fails with `invalid_client`. `issueAuthorizationCode()` reads the `client_id` in its `query` the same way, so a later request that issues the code can leave `client_id` out too.

  Packages: `oauth-provider`

- ed71a21: `oauthProvider()` accepts a new `authenticationContext` option that sets the `acr` and `amr` claims in ID tokens. List the classes you issue in `acrValuesSupported`, which discovery advertises as `acr_values_supported`, and return the current session's `acr` and `amr` from `resolve`. Previously every ID token carried `acr: "0"` and no `amr`, and that is still the default.
  
  With a resolver, a request whose essential `claims.id_token.acr` the session does not satisfy fails with `access_denied`. A voluntary request through `acr_values` continues and the ID token reports the session's current `acr`. A resolver that returns an `acr` outside `acrValuesSupported`, or an `amr` that is not a string array, fails the authorization with `server_error`. ID tokens from refreshed tokens keep the `acr` and `amr` of the original authorization.
  
  This release adds optional `acr` and `amr` columns to the `oauthRefreshToken` table, which every `oauthProvider()` setup needs. Apply them before deploying: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `oauth-provider`

- 9cb5cd0: `/oauth2/authorize` and `/oauth2/par` now reject a request that carries `authorization_details` with `invalid_authorization_details` when discovery advertises `authorization_details_types_supported`, instead of ignoring the details.
  
  Only extension grants, such as CIBA, issue authorization details. A server that advertises no types still ignores the parameter.

  Packages: `oauth-provider`

- 597cb4e: A new `beforeAuthorization` option runs your policy on each authorization request after validation, including pushed requests, before the provider sends the user to sign in or consent at `/oauth2/authorize`. Return `{ prompt: "login" }` to require a new sign-in even with a live session, or throw an `APIError` with an OAuth `error` to refuse the request. The client receives the error at its `redirect_uri` with `iss` and any `state` it sent. The provider issues no code and does not consume a request it loaded from `/oauth2/par`. Provider extensions can set the same hook. `issueAuthorizationCode()` runs it too, and returns a refusal to its caller directly. A policy result of `{ prompt: "login" }` fails there with `login_required`. This lets a deployment enforce `acr_values`, which the provider still treats as voluntary by default.

  Packages: `oauth-provider`

- 2417879: Plugins that extend `oauthProvider()` with `extendOAuthProvider()` can now define their own client registration fields with `clientMetadata`. A client with invalid values for those fields is rejected with `invalid_client_metadata` when it registers through `/oauth2/register` or a client metadata document, or when an admin creates or updates it, instead of when it first uses them.
  
  Dynamic registration and client metadata documents now accept the fields an extension declares as top-level fields and store them in the client's `metadata`. They still ignore all other unrecognized fields. Registration in setups without such an extension is unchanged.
  
  Updating a client with an empty `metadata` object now clears its stored metadata. Previously the update left the old metadata in place.

  Packages: `oauth-provider`

- bca6570: Client secret expiry now takes effect. If you set `clientRegistrationClientSecretExpiration`, or pass `client_secret_expires_at` to `adminCreateOAuthClient` or `adminUpdateOAuthClient`, the expiry is now saved on the client and returned as `client_secret_expires_at` when the client is registered or read. Once it passes, the token, introspection, and revocation endpoints reject the secret with `invalid_client`. Previously the value was discarded, every response reported `client_secret_expires_at: 0`, and the secret never expired.
  
  Clients created before you upgrade have no stored expiry, so their secrets still never expire. To give one an expiry, set `client_secret_expires_at` with `adminUpdateOAuthClient`; `0` removes it. A string value is read as a time span from now, such as `"90d"`. A string that is not a time span, or a timestamp too large to be a date, is rejected with `invalid_client_metadata`. Rotating a secret keeps the client's current expiry.
  
  This adds an optional `expiresAt` column to the `oauthClient` table, which must exist in your database before you deploy:
  
  - With the built-in Kysely adapter, run `npx @entro314labs/entro-auth-cli@latest migrate`.
  - With Prisma or Drizzle, run `npx @entro314labs/entro-auth-cli@latest generate` and apply the migration to your database before you deploy the regenerated client or schema. If the regenerated client or schema is deployed first, every request that reads an OAuth client fails, even if you never set an expiry.
  - MongoDB needs no migration.
  
  Until the column exists, creating or updating a client with an expiry fails, and so does every dynamic registration that issues a client secret when `clientRegistrationClientSecretExpiration` is set.

  Packages: `oauth-provider`

- 78a6840: Matching refresh requests that overlap on the same refresh token now get the same rotated response when `refreshTokenReuseInterval` is set, instead of `invalid_grant`. The duplicate waits for the first request to store its response, for at most five seconds whatever the interval, and fails with `invalid_grant` if the response does not appear in that time. A duplicate also stops waiting as soon as the first request fails, but if the failure cannot be recorded, it waits out the five seconds. A DPoP-bound duplicate reuses the proof the first check accepted. The default interval, `0`, is unchanged, and `mcp()` sets the interval to 30 seconds, so its clients get the new behavior.

  Packages: `oauth-provider`

- c0be1c1: Discovery now logs a warning when it ignores a metadata contribution: an OAuth provider extension or client discovery that sets a key the provider owns, such as `issuer`, or an extension that sets a key a client discovery already sets. Previously these contributions were dropped silently. The published values are unchanged, except that metadata keys named after `Object.prototype` members, such as `toString` or `__proto__`, were dropped before and are now published.

  Packages: `oauth-provider`

- c0be1c1: Discovery metadata warnings are now logged once per server instead of on every request to `/.well-known/openid-configuration` or `/.well-known/oauth-authorization-server`.

  Packages: `oauth-provider`

- dd55cd5: Token exchange now rejects a subject token that carries `authorization_details` with `invalid_request`, because the exchanged token would not carry the details the user approved.

  Packages: `oauth-provider`

- e65ee9e: When two OAuth provider extensions advertise the same list in discovery, such as `authorization_details_types_supported`, discovery now publishes both lists combined, in registration order and without duplicates. Previously only the first-registered extension's list appeared, so clients could not discover the values the other extension supports.
  
  This changes the documented rule that a metadata key two extensions contribute resolves to the first one registered. That rule now applies only when the values are not both lists, and those collisions still log a warning. Keys the provider owns are still never changed by extensions.

  Packages: `oauth-provider`

- c750fc5: OAuth providers can now notify relying parties through the browser with OpenID Connect Front-Channel Logout 1.0. Register a `frontchannel_logout_uri` on a client, using the scheme, host, and port of one of its `redirect_uris`. When a user logs out through `/oauth2/end-session` in the browser, the provider loads that URI in a hidden iframe with `iss` and `sid`, then continues to the verified `post_logout_redirect_uri`. Clients with this URI also receive `sid` in their ID tokens.
  
  Front-channel logout is reliable only when the provider and its relying parties share a registrable domain, because browsers block or partition third-party cookies. Use back-channel logout for relying parties on other sites. Providers with no front-channel clients see no change.
  
  Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `npx @entro314labs/entro-auth-cli@latest generate` if you manage the schema yourself, to add the `frontchannelLogoutUri` and `frontchannelLogoutSessionRequired` columns to `oauthClient`.

  Packages: `oauth-provider`

- 034da07: Plugins that extend OAuth Provider through `extendOAuthProvider()` can register `interactionRequests`: requests other than an authorization request, keyed by a query parameter, that users approve on the provider's sign-in, account selection, post-login, and consent pages. The provider resumes them through `/oauth2/authorize`, can require consent on every approval, and sends errors to a page the request names. `oauthDeviceAuthorization()` uses one keyed by `user_code`.

  Packages: `oauth-provider`

- 2b50aa7: `provider.issueAuthorizationCode()` accepts `amr`, so a plugin endpoint can report the authentication methods it verified, such as `["pwd", "otp"]`. `authenticationContext.resolve` receives them as `amr` and decides the code's `acr` and `amr`. Without a resolver, the ID token carries the reported `amr`, as with `issueTokens()` and `completeCibaRequest()`. `auth_time` still comes from the session.

  Packages: `oauth-provider`

- 558f5b4: `provider.issueAuthorizationCode()` accepts `serverContext`, so a plugin endpoint can store its own values with the code and read them back when the client redeems it, as `verificationValue.serverContext` in `customTokenResponseFields`. The values are kept apart from the code's user, session, scopes, and bindings, so they cannot change the tokens, and a code from `/oauth2/authorize` never carries any.

  Packages: `oauth-provider`

- b6e1383: Plugin endpoints can now issue authorization codes without a redirect: `issueAuthorizationCode({ query, session })` on the provider API (`getOAuthProviderApi`) returns a code for a signed-in user. Your endpoint authenticates the user; the code is issued for the session you pass, without account selection.
  
  The request is checked as `/oauth2/authorize` checks it, including the client, the `redirect_uri` when present, scopes, claims, resources, and PKCE. The user's stored consent or the client's `skip_consent` is required. A step that needs a page fails with `consent_required`, `login_required`, or `interaction_required` instead of redirecting, and an unmet essential `acr` fails with `access_denied`. `prompt=login` and `max_age=0` are accepted when your endpoint signs the user in during the same request and passes that new session. Without `redirect_uri`, the code is only returned, and the token request omits `redirect_uri`.
  
  The method authenticates the client from the request as `/oauth2/par` does, binds the code to the key of a DPoP proof on the request, and leaves client credentials out of the stored request. A `client_id` that names another client fails with `invalid_client`, and a `dpop_jkt` that names a key other than the proof's fails with `invalid_dpop_proof`. A required PAR policy applies only to `/oauth2/authorize` and does not block the method, which rejects a `request_uri`.

  Packages: `oauth-provider`

- 9cb5cd0: Extension grants can now pass RFC 9396 `authorizationDetails` to `issueTokens`, and the provider issues them as `authorization_details` in the token response, in a JWT access token, and at introspection of an opaque access token.
  
  A detail with `locations` goes only to a token for one of those resources. `customAccessTokenClaims` and a resource's `customClaims` cannot replace the details or add any. An issuance with details gets no refresh token, because refreshed tokens would not carry them. The new `OAuthAuthorizationDetail` type describes one detail.

  Packages: `oauth-provider`

- 21a4a27: `provider.issueAuthorizationCode()` reuses the results of `authenticateClient()` and `verifyDpopProof()` from the same request, so a plugin endpoint can check the client and its DPoP key before the user's credentials and then issue the code. Before, the second check rejected a `private_key_jwt` assertion or a DPoP proof as replayed. A `client_id` or `dpop_jkt` in the query must match what those calls proved, and without a `dpop_jkt` the verified proof's key binds the code, and only results the provider produced on that request are reused.

  Packages: `oauth-provider`

- 9bf21d1: The provider now refetches a client's `jwks_uri` for an unknown key at most once every 60 seconds per cached key set for that URI. Before, every `private_key_jwt` assertion naming a key missing from the cached key set made the provider call the client's endpoint, so anyone who knew a `client_id` could trigger those calls repeatedly. An assertion signed with a key missing from the cached key set now fails with `invalid_client` if another unknown-key refetch of that `jwks_uri` started in the last 60 seconds, even when that refetch failed, unless a request has already cached a set that holds the key. To rotate keys without failures, keep the `jwks_uri` reachable, publish the new key and wait 5 minutes before signing with it.

  Packages: `oauth-provider`

- e030f98: The OAuth provider accepts ML-DSA client keys for `private_key_jwt` when its runtime can verify them (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag): an `AKP` key in `jwks` or at `jwks_uri` that names `ML-DSA-44`, `ML-DSA-65` or `ML-DSA-87` in `alg`. On those runtimes the metadata lists the three among the endpoints' signing algorithms; on any other, nothing changes.

  Packages: `oauth-provider`

- aa33128: The OAuth provider can now serve pushed authorization requests (RFC 9126). Set `pushedAuthorizationRequests: { enabled: true }` on `oauthProvider()`, and clients can send their authorization parameters to `POST /oauth2/par` with their usual client authentication. The endpoint validates them as `/oauth2/authorize` would and returns a `request_uri` for that client alone. The client has 60 seconds by default to send the user to `/oauth2/authorize` with it. The user can then reload the authorization URL and take as long as `codeExpiresIn` to sign in, and the `request_uri` issues one authorization code. Discovery advertises `pushed_authorization_request_endpoint`. A DPoP proof sent with the push binds the authorization code to that key (RFC 9449 §10.1), and a pushed `dpop_jkt` that names another key fails with `invalid_dpop_proof`.
  
  To require pushed requests from every client, also set `required: true` in `pushedAuthorizationRequests`. To require them from one client, register it with `require_pushed_authorization_requests: true`. That registration fails with `invalid_client_metadata` unless the server serves `/oauth2/par` (PAR enabled and `grantTypes` includes `authorization_code`) or you set `requestUriResolver`. A plain authorization request then fails with `invalid_request`, while login, consent, and other screens keep working. When you also use `requestUriResolver`, the authorize endpoint looks up values that `/oauth2/par` issued first and calls your resolver for any other value, including one that expired or already issued its code.
  
  The per-client policy adds a `requirePushedAuthorizationRequests` column to the `oauthClient` table, even if you leave PAR off. Apply it before deploying, because requests fail until the column exists: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `oauth-provider`

- d268e42: The provider now owns the `ba_sub` access token claim, so a value for it from `customAccessTokenClaims`, an extension, or a resource's `customClaims` is dropped with a warning. A JWT access token issued before the upgrade that carries your own `ba_sub` is inactive until the client refreshes it. Rename your claim if you set `ba_sub`.

  Packages: `oauth-provider`

- 3d9db7a: `provider.resolveConfirmation()` accepts an `expectedJkt` option, so an extension grant can keep a DPoP-bound token bound to the same key, as the built-in refresh and token exchange grants do. With `expectedJkt`, the request must carry a DPoP proof signed by that key, or client authentication must return a `confirmation` with the same `jkt`. Otherwise the request is rejected, as on refresh. Calls without `expectedJkt` behave as before.

  Packages: `oauth-provider`

- d703d4f: Grant extensions and companion plugins can call `resolveSubject({ userId, client })` on the provider API to get the `sub` a client sees for a user.

  Packages: `oauth-provider`

- 59ac3db: ID tokens, JWT access tokens, introspection responses, and back-channel logout tokens now carry the same `iss` as the discovery `issuer`. Before, they carried `jwt.issuer` or the base URL as configured, so a trailing slash, an uppercase host, or a default port gave them an `iss` that clients checking against discovery rejected, and the end-session endpoint rejected the provider's own ID tokens as `id_token_hint`. The resource client's default `authorization_servers` entry is now the discovery issuer too. Entro Auth's own checks in the same process accept both values, so tokens issued before the upgrade keep working. The resource client expects the discovery issuer alone when it checks a signature against keys fetched from a URL (`jwksUrl`, or the JWT plugin's `jwks.remoteUrl`) and you pass no `verifyOptions.issuer`, as RFC 9068 requires an exact match. A verifier outside Entro Auth that pins the configured value must switch to the discovery `issuer`, and accept both values until JWT access tokens issued before the upgrade expire, as the 1.8 upgrade guide describes.

  Packages: `oauth-provider`

- 638524c: `allowedScopes` now has one storable contract across adapters:
  
  - In plugin configuration, omit `allowedScopes` (or pass `null`) to allow every requested scope. An empty array (`[]`) in config is rejected at startup with guidance to use `disabled: true` to prevent ambiguity with blocking access.
  - In `adminCreateOAuthResource`, omitting `allowedScopes` allows every requested scope (unrestricted). Passing explicit `null` to either admin endpoint resets to unrestricted, while omitting `allowedScopes` on `adminUpdateOAuthResource` leaves the stored allowlist unchanged. Passing `[]` to either endpoint is rejected, mirroring the config validation. Use `disabled: true` to stop issuing tokens for a resource.
  - A non-empty array is an allowlist; scopes outside it are removed and an empty intersection is rejected with `invalid_scope`.
  - Newly created or seeded unrestricted resources are stored as `allowedScopes: []` instead of `null`, enabling consistent storability across adapters (such as Prisma on PostgreSQL where list columns cannot store `null`). Admin responses serialize an unrestricted allowlist as `null`, which echoes back cleanly.
  - Rows created before this change remain as stored (which may hold `allowedScopes: null` in SQL databases); both `null` and `[]` are treated as unrestricted at token issuance and both serialize as `null` on the wire. Passing an explicit `[]` to the admin endpoints is rejected. Omit the field or pass `null` instead. Updating a row with `null` normalizes the stored value to `[]`.
  
  **Migration:** resources whose stored `allowedScopes` is empty currently refuse every token. This includes Prisma rows where SQL `NULL` was read back as `[]`. After upgrading, those resources allow every requested scope, so the change fails open. Before the first 1.8 process starts, find the stored resources with an empty `allowedScopes` and set `disabled: true` on each one that relied on denying every scope, or give it real scopes. 1.8 admin responses return `null` for a stored `[]`, so list these rows with the 1.7 `adminListOAuthResources` endpoint or a direct database query. Once 1.8 writes `[]` for unrestricted resources, even a database query cannot tell those rows from legacy deny-all rows. A token request that names a disabled resource fails with `invalid_target` and issues no new tokens for it. Access tokens already issued keep verifying until they expire, and refresh tokens for the resource fail with `invalid_target`. A deployment that runs 1.7 and 1.8 together reads a stored `[]` differently: 1.7 denies every scope and 1.8 allows every scope. Existing rows are not rewritten and no schema migration is required. Configured `resources` entries with `allowedScopes: []` fail validation at startup, and the `mcp()` resource no longer needs the explicit workaround.

  Packages: `oauth-provider`

- 2b50aa7: `provider.validateAuthorizationRequest()` checks an authorization request before the user signs in, so a plugin endpoint that signs users in over several requests can reject an invalid request on the first one. It applies the same request validation as `/oauth2/authorize` and leaves the `beforeAuthorization` hook to `issueAuthorizationCode()`. It throws the same OAuth errors as 400 responses without redirecting, issues no code, stores no pushed request, and returns the validated query with a public view of the client. The result is advisory: the endpoint still authenticates confidential clients, and `issueAuthorizationCode()` checks the request again.

  Packages: `oauth-provider`

- 0a0101b: `provider.verifyDpopProof()` accepts an `expectedJkt` option, so a plugin endpoint can require a later request to carry a DPoP proof signed with the key an earlier request proved. A missing proof, or a proof signed with another key, fails with `invalid_dpop_proof`. On the request that issues the code, set `dpop_jkt` in the `issueAuthorizationCode()` query instead, which checks the proof the same way.

  Packages: `oauth-provider`

- dcc9d6f: Replaying a rotated refresh token now revokes only that token's grant, not every refresh token the client holds for the user. It deletes the grant's refresh tokens and the opaque access tokens linked to them, and JWT access tokens stay valid until they expire unless `revocableJwtAccessTokens` revokes them. The user's other grants with the same client, including those a device code or a CIBA request started, keep working. A refresh token with no grant ID, such as one rotated before you upgrade, names no grant, so its replay still deletes every refresh token the client holds for the user, and a refresh still issuing tokens under it isn't stopped.

  Packages: `oauth-provider`

- 4b52db2: A protected resource can now receive opaque access tokens instead of JWTs, by setting `accessTokenFormat: "opaque"` on it, or on `resourceDefaults` for every resource that does not set its own. The token keeps the resource as its audience, so introspection reports it in `aud` and `verifyResourceRequest({ audience })` accepts it only for that resource. Resources without the setting keep receiving JWTs when the request names them and the JWT plugin is enabled. A request for several resources whose formats differ fails with `invalid_target`.
  
  This adds an `accessTokenFormat` column to `oauthResource`. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or generate and apply the schema, before deploying, because the schema check fails every request until the column exists.

  Packages: `oauth-provider`

- 9f53222: `/oauth2/revoke` and `/oauth2/introspect` now follow RFC 7009 and RFC 7662 when they look up the presented token. Check your clients and tests for these changes:
  
  - `/oauth2/revoke` returns `200` for an unknown or already revoked token. Before, it returned `400 invalid_request`, including for a second revoke of the same refresh token and for a revoke that raced a refresh.
  - A token sent with the wrong `token_type_hint` is found. Before, `/oauth2/revoke` returned `400` and left the token active, and `/oauth2/introspect` reported `{ "active": false }` for a valid token.
  - Revoking a token issued to a different client returns `400 invalid_request` when the caller is a confidential client. Before, it returned `200` without revoking anything, or `400 unsupported_token_type` for a JWT access token. A public client gets `200`, and the token stays valid.
  - A JWT-shaped token that fails verification (for example `alg: none`, a forged signature, or an unknown `kid`) is treated as an invalid token: `200` from revoke, `{ "active": false }` from introspect, and `401 invalid_token` from userinfo. Before, all three returned `500`.
  - At `/oauth2/token`, a refresh token without the configured `prefix.refreshToken` now gets `400 invalid_grant`, like any other unknown refresh token. Before, it got `400 invalid_token`.
  - An async `formatRefreshToken.encrypt`, such as the JWE example in the docs, now works. Before, the issued refresh token was the string `[object Promise]`.
  - In an extension grant handler, `provider.validateAccessToken` returns `{ active: false }` for an unknown token instead of throwing. `provider.requireActiveAccessToken` still throws.
  
  A valid JWT access token still returns `400 unsupported_token_type` from revoke, and failed client authentication still returns `401`.

  Packages: `oauth-provider`

- d2ce298: The token endpoint now exchanges an authorization code that carries no scopes for an access token with no scopes. Before, a request with an empty `scope` parameter, such as `scope=`, from a client that has registered scopes got a code that `/oauth2/token` then rejected with `400 invalid_scope` and the description "client does not allow scope ". The endpoint now ignores empty entries in a code's scope list. A code for a scope the client no longer has is still rejected.

  Packages: `oauth-provider`

- c7c8331: If you set a `reference_id` claim on access tokens yourself, through `customAccessTokenClaims`, an extension, or a resource's `customClaims`, it is now dropped with a warning, because the provider sets this claim itself. Rename your claim to keep sending it. When `postLogin.consentReferenceId` returns a consent reference, such as an organization, JWT access tokens now include it as `reference_id`, and introspection returns it. Setups that use neither see no change to their tokens.
  
  Services that receive a user's access token, such as an MCP server or a backend for frontend, can now exchange it for an access token to another registered API with OAuth 2.0 Token Exchange (RFC 8693), instead of forwarding the user's token. Add `oauthTokenExchange()` next to `oauthProvider()` and register the service as a confidential client with the `TOKEN_EXCHANGE_GRANT_TYPE` grant. The exchanged token represents the same user and keeps the consent reference, such as the organization, the user approved. It is limited to the subject token's scopes and never outlives the subject token. Delegation (`actor_token`) and refresh tokens for exchanged tokens are not supported yet.
  
  Extension authors can pass `maxExpiresAt` to `issueTokens` to cap when the access token expires.

  Packages: `oauth-provider`

- 0d4609f: The `/oauth2/token`, `/oauth2/introspect`, and `/oauth2/revoke` endpoints now reject form parameters sent more than once with `400 invalid_request`, and the description names the parameter. For example, `code=a&code=b` at the token endpoint, for any grant type, returns "code must not be repeated", and `token=a&token=b` at introspection returns "token must not be repeated". Before, these endpoints used the last value, so the token endpoint could issue tokens and introspection or revocation acted on a token other than the first one sent. At the token endpoint, `resource` and `audience` may still repeat, and extension grants now receive every `audience` value instead of only the last one. A parameter sent without a value counts as omitted wherever it appears, so `scope=read&scope=` is the same as `scope=read`. Clients that send each parameter once and never send an empty value are unaffected.
  
  A malformed `resource` at the token endpoint, such as one with a fragment or a relative URI, now returns `invalid_target` instead of `invalid_request`. If your client matches on the error code for these requests, update it. An empty `resource` is now treated as omitted, as RFC 6749 §3.2 requires; before, `resource=` returned `invalid_request`.
  
  Token, introspection, registration, and end-session requests rejected by schema validation, such as a missing `grant_type`, now carry `Cache-Control: no-store`, like every other response from those endpoints.

  Packages: `oauth-provider`

- 08dba6c: `customTokenResponseFields` and `extensions[].claims.idToken` contributors now run after the DPoP check and after `beforeTokenIssuance`.
  
  A token request with a rejected DPoP proof no longer reaches either callback. An error thrown from either now comes after the request's DPoP proof is used. For authorization code, device code, and CIBA requests, it also comes after the one-time credential is consumed, so a retry needs a new code or request. Refresh and client credentials requests need only a new proof. If you throw from one of them to refuse tokens, move that check to `beforeTokenIssuance`, which runs before a device code or CIBA request is consumed.

  Packages: `oauth-provider`

- f9339b6: The new `onTokenRevoked` option reports a grant or an access token the provider revokes, one event per revocation request, so you can tell resource servers that verify JWT access tokens locally, or keep an audit log, without matching verification-store identifiers.
  
  It reports a client's revocation at `/oauth2/revoke` and the grant revocation that follows reuse of a refresh token or an authorization code. Each event identifies the revoked grant when a `grantId` exists, or the access token's `jti` when present, along with the client and why it happened. Keep your revocation record until the affected tokens expire; lowering the configured access-token lifetime or its per-grant ceiling can require retaining it longer. It does not report an ended session, a disabled or deleted client, a deleted resource, a deleted consent, or grant revocation on password reset. Delivery is best effort: an error the callback throws is logged without changing the response.

  Packages: `oauth-provider`

- 23ad504: Introspecting an opaque access token now returns the `accessTokenClaims` a grant passed to `issueTokens`. Before, only JWT access tokens carried them, and opaque-token introspection dropped them. The provider stores them on the token row with its own claim names, such as `sub` and `client_id`, removed, and merges them back with the same precedence a JWT uses. Only clients allowed to introspect the token receive them.
  
  **Behavior change:** a custom grant that passed `accessTokenClaims` while issuing opaque tokens will now see those claims at introspection, at `provider.validateAccessToken`, and in token exchange subject-token checks such as `may_act`. The stored claims stay in the database until the token row is deleted, so keep personal data out of them when the resource server can look it up instead.
  
  **Migration required:** opaque access tokens store these claims in a new optional `accessTokenClaims` column on `oauthAccessToken`. Before upgrading, run `npx @entro314labs/entro-auth-cli@latest migrate`, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the generated schema with your ORM's migration tool. With the Kysely, Prisma, or Drizzle adapter, the default schema check fails every request until the migration runs.

  Packages: `oauth-provider`

- d703d4f: Pairwise clients can now receive their pairwise `sub` in JWT access tokens, so decoding one no longer reveals the user ID in `sub`. Set `accessTokenSubject: "pairwise"` with `pairwiseSecret` to opt in. These tokens also carry the user ID encrypted in a `ba_sub` claim, which UserInfo, introspection, and token exchange use to find the user. The same claim carries the token's real `act` and `may_act`, with user IDs where clients see pairwise values.
  
  Resource servers that read `sub` from these tokens see a different value for the same user under each sector. The default, `"user"`, keeps the user ID in `sub`. In delegated tokens from token exchange, each user in `act` is named by the `sub` that client sees for that user, and a service keeps its client ID.

  Packages: `oauth-provider`

- d3a3624: Introspection of a delegated access token no longer shows a pairwise client the user IDs of users who acted through token exchange. Each user in `act` is named by the `sub` that client sees for that user. JWT access tokens carry the same values when `accessTokenSubject` is `"pairwise"`; with the default `"user"`, they still carry user IDs in `act`. A service named in `act` keeps its client ID, and `may_act` still matches user IDs.

  Packages: `oauth-provider`

- 20176ed: Introspection no longer shows a pairwise client the user ID in `may_act.sub`. It presents that user by the `sub` the client sees, and JWT access tokens do the same when `accessTokenSubject` is `"pairwise"`. With the default `accessTokenSubject: "user"`, JWTs still carry the user ID, as they do in `sub`. The exchange still matches the real IDs: the user ID for a user and the client ID for a service. A `may_act` that names a service by `sub` needs `sub_profile: "service"` to keep its client ID.

  Packages: `oauth-provider`

- 6e5a88e: Pairwise clients with authority-free private-use redirect URIs, such as `com.example.app:/callback`, or loopback redirect URIs, such as `http://localhost:8787/callback`, now each receive a `sub` of their own. Previously, unrelated clients of either kind could receive the same pairwise `sub`. HTTPS clients on the same host still share a `sub`.
  
  This adds a `sectorIdentifier` column to the `oauthClient` table. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `npx @entro314labs/entro-auth-cli@latest generate` for your ORM, before upgrading. Existing clients keep their current `sub`; the new rule applies to clients created after the upgrade.

  Packages: `oauth-provider`

- 4df74f1: `accessTokenExpiresIn` can now be a function that decides the access token lifetime per user grant. It receives the user, the client, the scopes, and the grant type, never anything from the request, and it runs again at each refresh. A throw fails the request, and an unusable result falls back to one hour, or to `accessTokenMaxExpiresIn` when that is lower. A result above the new `accessTokenMaxExpiresIn`, which defaults to one hour, is lowered to it. The grant revocation entry lasts that long plus one second, and the record of a redeemed authorization code lasts the longer of that and `refreshTokenExpiresIn`, so raise it to let the function return more. A number behaves as before, and `client_credentials` tokens still use `m2mAccessTokenExpiresIn`. Code that reads `accessTokenExpiresIn` from your options now sees a number or a function.

  Packages: `oauth-provider`

- 2e65ae2: Access-token claims set to `undefined` are now left out instead of removing a claim of the same name from a lower-priority source. The rule covers every access-token claim source: extension claims, per-issuance `accessTokenClaims`, `customAccessTokenClaims`, and per-resource `customClaims`. It matches how ID token and UserInfo claims already work, and JWT and opaque access tokens now return the same claims.
  
  **Behavior change:** before, `customAccessTokenClaims: () => ({ tenant: user.tenantId })` with no `tenantId` removed a `tenant` claim that an extension or `issueTokens` set, in both token formats. A per-issuance `undefined` did the same in JWT access tokens. The lower-priority value now stays. To override it, return a value, such as `null`.

  Packages: `oauth-provider`

- 670b682: Clients created through dynamic client registration, a Client ID Metadata Document, or `createOAuthClient` can now use RP-initiated logout at `/oauth2/end-session` when you set the new `clientRegistrationEnableEndSession` option. Before, only clients an administrator created with `enable_end_session: true` could log out, and every other client was refused.
  
  Pass `true` to allow it for every such client, or a function that decides from the client's validated metadata and its `registrationSource` (`"dynamic"`, `"clientMetadataDocument"`, or `"createOAuthClient"`). The option defaults to `false`, so existing setups behave as before. Entro Auth decides when it creates the client, and a metadata document refresh never changes the decision.
  
  A client allowed to log out must keep each `post_logout_redirect_uris` entry on the scheme, host, and port of one of its `redirect_uris`, so logout never redirects users anywhere authorization could not. Loopback hosts such as `localhost` and `127.0.0.1` match on any port, and private-use URIs such as `com.example.app:/logout` match on scheme and authority. A metadata document client may also use its `client_id` origin. Registration or a refresh that breaks this rule fails with `invalid_client_metadata`.

  Packages: `oauth-provider`

- 4cf8fa4: `provider.requireActiveAccessToken` now refuses a DPoP-bound access token with `401 invalid_token` and a `DPoP` challenge. Before, it accepted the token without checking a DPoP proof, so a leaked DPoP-bound token worked at an endpoint that used it. Endpoints that call `requireActiveAccessToken` and then `enforceDpopBinding` now reject every DPoP-bound token; replace both calls with `provider.verifyResourceRequest()`, which checks the proof. `provider.validateAccessToken` still returns the claims of any token.

  Packages: `oauth-provider`

- 4b21a39: `authorization_details_types_supported` in protected resource metadata is now typed as `string[]`, matching RFC 9728. The type previously accepted only a single string, so metadata built from it was not a valid JSON array. If you pass this field to `getProtectedResourceMetadata`, wrap the value in an array.

  Packages: `oauth-provider`

- 10243fd: JWT access tokens can now be revoked at `/oauth2/revoke` when you set `revocableJwtAccessTokens: true`. A revoked token is reported inactive by introspection and `validateAccessToken`, and UserInfo rejects it, until the token expires. With secondary storage alone, an evicted entry makes the token valid again, so use storage that keeps entries until they expire or set `verification.storeInDatabase: true`. Resource servers that verify tokens locally against the JWKS don't see the revocation and must introspect to honor it. The option is off by default because each of those checks adds a verification-store lookup. It adds no columns of its own: revocation by grant uses the `grantId` columns that every `oauthProvider()` setup needs in this release.

  Packages: `oauth-provider`

- 9c5d7c2: With `revocableJwtAccessTokens`, revoking a refresh token now also revokes the JWT access tokens of its grant, including those issued before earlier rotations. The same happens when a rotated refresh token or an authorization code is replayed. With the option on, JWT access tokens issued with a refresh token or for an authorization code carry the grant in a new `grant_id` claim, and each introspection, UserInfo, or `validateAccessToken` check of such a token looks up the grant as well as the token.

  Packages: `oauth-provider`

- 9c5d7c2: Revoking a refresh token at `/oauth2/revoke` now deletes every opaque access token of its grant, including those issued before earlier refreshes. Previously only the access tokens issued alongside that exact refresh token were deleted, so a token from before the last refresh stayed active until it expired. Opaque access tokens issued before you upgrade are still deleted only with the refresh token that issued them.
  
  This release adds optional `grantId` columns to the `oauthRefreshToken` and `oauthAccessToken` tables, which every `oauthProvider()` setup needs. Apply them before deploying: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in Kysely adapter, or run `npx @entro314labs/entro-auth-cli@latest generate` and apply the schema with your ORM.

  Packages: `oauth-provider`

- fc81d8e: `oauthTokenExchange()` now supports RFC 8693 delegation. A service can send an `actor_token` with `actor_token_type=urn:ietf:params:oauth:token-type:access_token`. The exchanged token then names the actor in an `act` claim, nesting earlier actors from the subject token. Introspection returns `act` for JWT and opaque access tokens. Before, any request with `actor_token` failed with `invalid_request`.
  
  The actor token must be an active access token this server issued to the exchanging client, such as the service's own `client_credentials` token. A delegated token, one that already carries `act`, cannot be an actor token. A subject token with a `may_act` claim can only be exchanged by an actor that matches it. `delegation.maxDepth` limits the number of actors and defaults to `1`. Set it to `0` to keep rejecting actor tokens. `allowExchange` now also receives `actor` and `act`, and `delegation.actorClaims` adds your own fields to the current actor's entry.
  
  Introspection now reports an opaque access token inactive when its user no longer exists. Before, adapters without foreign keys, such as MongoDB, returned it as active without a `sub`.
  
  **Breaking for claim contributors:** `act` is now owned by the authorization server, like `cnf`. A value set by `customAccessTokenClaims`, an extension `claims.accessToken` contributor, or a resource's `customClaims` is stripped with a warning. Custom grants can pass `act` to `issueTokens` instead.
  
  **Migration required:** opaque delegated tokens store their actor chain in a new optional `act` column on `oauthAccessToken`. Run `npx @entro314labs/entro-auth-cli@latest migrate` or `npx @entro314labs/entro-auth-cli@latest generate` before upgrading.

  Packages: `oauth-provider`

- a503a34: Public clients can now use token exchange when you opt in with `oauthTokenExchange({ publicClients: "dpop-bound" })`. Such a client can exchange only a DPoP-bound access token issued to itself, must send a DPoP proof from that token's key, and gets a token bound to the same key. It cannot send an `actor_token`. Without the option, public clients still get `invalid_client`.

  Packages: `oauth-provider`

- 4913d04: `updateOAuthClient` now rejects a new `post_logout_redirect_uris` entry with `invalid_client_metadata` when the client may use RP-initiated logout and none of its `redirect_uris` share the entry's scheme, host, and port. Before, a client's owner could point logout redirects at any origin.
  
  The rule matches registration: loopback hosts match on any port, and private-use URIs match on scheme and authority. Entries the client already has are kept, so post-logout URIs an administrator set stay valid, and `adminUpdateOAuthClient` is not limited by the rule, except when it grants `enable_end_session` to a client you do not own. That grant checks every stored entry, so it fails with `invalid_client_metadata` if an existing entry is on another origin. A metadata document client may also use the origin of its `client_id`.

  Packages: `oauth-provider`

- e1fb9ff: UserInfo now answers an access token without the `openid` scope with `403 insufficient_scope` and a challenge naming `openid`, as RFC 6750 and OpenID Connect describe. Before, it returned `400 invalid_scope`.
  
  UserInfo no longer reads an `Authorization` header without the `Bearer` or `DPoP` scheme as a bare token. Such a request now gets a `401` challenge, like a request without a token. Send the token as `Authorization: Bearer <token>`.

  Packages: `oauth-provider`

- 09439cc: New package for OpsisID, the EU identity verification service. `opsisidSignIn` is a Generic OAuth provider that signs people in with their country's eID through OpsisID's OpenID Connect provider; the app gets a subject that stays the same for the person and no personal data unless OpsisID granted a disclosure. The `opsisid()` plugin verifies a signed-in user (`/opsisid/verify`), naming the user in a pushed authorization request so they cannot verify as someone else, keeps each result in an `opsisidVerification` table, and records a reviewer's later decision from OpsisID's signed webhook (`/opsisid/webhook`).

  Packages: `opsisid`

- 5c85e33: The passkey plugin takes `registration.algorithms`, the WebAuthn algorithm identifiers offered for a new passkey, most preferred first; a passkey made with any other is refused. Left unset, ML-DSA-44 (`-48`), a post-quantum signature, is offered first where the server runtime can verify it (Node.js 24.7.0 or later, Deno 2.8.2 or later), as since SimpleWebAuthn 14. Set `[-8, -7, -257]` to keep to the classical algorithms when sign-in may run on a runtime without ML-DSA.

  Packages: `passkey`

- 05eab8e: `androidPasskeyOrigin` and `androidAssetLinks` turn the SHA-256 fingerprint of an Android app's signing certificate into the two things passkeys in that app need: the `android:apk-key-hash:` origin for the plugin's `origin` list, and the statement to serve at `/.well-known/assetlinks.json`.

  Packages: `passkey`

- 0fdf066: The passkey client says when a prompt was closed, as opposed to failing. The errors of `addPasskey`, `signIn.passkey` and `verifySecondFactor` carry a `reason` of `"cancelled"` or `"already-registered"` when the browser's prompt ended that way, and `getPasskeyCeremonyEnd(error)` reads it. Their `code` is unchanged.

  Packages: `passkey`

- 83ed33c: `passkeyClient({ ceremony })` runs the passkey ceremonies in a sheet of the app's own, so the client works where there is no `navigator.credentials`: a React Native app hands in the calls of its passkey module and uses `addPasskey`, `signIn.passkey` and `verifySecondFactor` as on the web. `passkeyCeremonyEnded` is what such a ceremony throws to say its sheet was closed. Tested against the server with a software authenticator; not run on a device.

  Packages: `passkey`

- 228c846: Removing a passkey now needs a fresh session, as adding one already did. `/passkey/delete-passkey` from a session that signed in longer ago than `session.freshAge` answers 403 `SESSION_NOT_FRESH`. Before, a stale session could take away a way in that it could not have added. Handle the refusal as for the other fresh-session routes: have the person prove who they are again, then repeat the request. The Iris `AccountSecurity` block already asks "is it you?" for it. An account that has neither a password nor two-factor can answer there only where the app offers a code by email (`emailCode`, with the `emailOTP` plugin); elsewhere it signs in again first.

  Packages: `passkey`

- 654f855: The passkey plugin can tell the browser where to offer a passkey first: `registration.hints` and `authentication.hints` on the server, and `hints` on the client's `addPasskey` and `signIn.passkey` for one call. With `["client-device"]` a desktop browser offers the device's own fingerprint reader before a phone or a security key. A hint orders the choices and removes none.

  Packages: `passkey`

- 4b6f290: A passkey used from a signed-in session of an account with two-factor on (`authClient.passkey.verifySecondFactor()`, with nothing left to set up) now renews the session, as a right code from an authenticator app does: a new token, the same session, fresh again. It answered success and left the session as it was, so an account whose second step is a passkey had no way to make a session fresh short of signing in again.
  
  A client that stores the session token itself must take the new one from the response.

  Packages: `passkey`

- de9fb2b: The passkey plugin now applies `authenticatorSelection.userVerification` to both ceremonies. The configured policy is requested during authentication as well as registration, and when it is `required`, responses without the user verification flag are rejected.

  Packages: `passkey`

- f3e2877: OIDC SSO providers that use `tokenEndpointAuthentication: "private_key_jwt"` can now sign client assertions for the provider's registered `issuer`, as RFC 10070 §4 asks, by setting the new `oidcConfig.clientAssertionAudience: "issuer"`. Assertions still name the token endpoint URL by default, which most identity providers require. Set `"issuer"` to sign in to a Entro Auth 1.8 authorization server, which by default accepts only its issuer. Provider responses return the setting in `oidcConfig.clientAssertionAudience`.

  Packages: `sso`

- 68ad66d: OIDC and SAML providers that send no email can now sign users in through the new `mapProfileToUser` option.
  
  - It runs on every SSO sign-in before the user is looked up, and returns the `email`, `name`, and `image` to use, such as a placeholder from `createPlaceholderEmail` in `@entro314labs/entro-auth-core/utils/email`. Previously an OIDC sign-in without an email always failed with `error_description=missing_user_info`.
  - An email that differs from the provider's must be an email address and is never marked verified.
  - A callback that throws or returns an invalid result redirects with `error=SSO_PROFILE_MAPPING_FAILED`.

  Packages: `sso`

- 68ad66d: SAML sign-in now uses the `NameID` as the user's email only when its `Format` is `urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress`.
  
  - **Breaking:** providers that send no email attribute and a NameID in another Format, or with no Format, now fail with `error=missing_user_info`, including for users who signed in that way before. Previously any NameID became the email, even when it was not an address.
  - To keep these users signing in, send an `email` attribute or the `emailAddress` NameID Format from the IdP, set `samlConfig.mapping.email` to the attribute it does send, or return the NameID from `mapProfileToUser` as the SSO provisioning docs describe. The server log names the Format the IdP sent.
  - Without `samlConfig.mapping.email`, the email is also read from the `http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress`, `mail`, and `urn:oid:0.9.2342.19200300.100.1.3` attributes.
  - A SAML response without a NameID now redirects with `error=missing_user_info`, not `error=saml_error`.

  Packages: `sso`

- 68ad66d: SAML users who sign in without a name attribute now get their email as their name, not the NameID.
  
  - Previously an opaque NameID such as `a1b2c3d4-opaque` became the stored display name. The name attributes are `displayName`, `givenName`, and `surname`, unless remapped in `samlConfig.mapping`.
  - In `mapProfileToUser`, `providerUser.name` is `undefined` in that case, and a name the callback returns is used.
  - Existing users keep their stored name, unless `resolveUser` links them with `profile: "update"`, or `account.accountLinking.updateUserInfoOnLink` is on when their SSO account is first linked by email.

  Packages: `sso`

- 4f92394: SAML now runs on samlify 2.15, which tightens the checks on signatures, logout messages and IdP metadata.
  
  - Login responses also go through samlify's new signature-placement, bearer subject-confirmation and session-lifetime checks. Entro Auth still checks `Audience`, `Destination` and `Recipient` itself, so `samlConfig.audience` and the default ACS URL keep working.
  - A LogoutRequest or LogoutResponse must name one of the SP metadata's `SingleLogoutService` locations as its `Destination`. Otherwise the SLO endpoint answers 400.
  - IdP signing certificates must be base64, optionally PEM-wrapped. A provider stored with any other `cert` value fails when Entro Auth builds its IdP.

  Packages: `sso`

- e5fcffa: New package for TanStack Start. `authHandlers` are the handlers of the auth route, also for a server that builds its auth instance per request. `sessionToken` and `tokenStore` keep one session token (the `jwt` plugin) between the browser and the server for calling another API: the browser asks `/token` once and keeps the answer in a cookie, and a page rendered on the server sends that token instead of signing a new one.

  Packages: `tanstack-start`

### Patch Changes

- aa3a30d: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

  Packages: `agent-auth`, `core`, `entro-auth`, `opsisid`, `passkey`

- d0cf59e: Provider configs given in `AGENT_AUTH_PROVIDERS` or `AGENT_AUTH_PROVIDERS_FILE` are checked against the `ProviderConfig` type: a config that does not match (a missing `issuer`, `endpoints` or other required field, or a value of the wrong type) is ignored with a warning that names the field, instead of reaching the client unchecked. Unknown fields are kept. An invalid file now falls back to `AGENT_AUTH_PROVIDERS`, as an unreadable one already did.

  Packages: `agent-cli`

- 1ad1fbf: `entro-auth-agent --version` and the MCP server's info report the package's version instead of `0.1.0`.

  Packages: `agent-cli`

- 2408404: Every plugin now exports its error codes as `<PLUGIN>_ERROR_CODES` from both its server and its client entry point (CIBA, which has no client entry point, from its server entry), and every client plugin that has codes carries them as `$ERROR_CODES`, so an application or the i18n plugin can import any plugin's codes the same way.
  
  - Newly exported from the server entry: `ADMIN_ERROR_CODES`, `ANONYMOUS_ERROR_CODES`, `CAPTCHA_ERROR_CODES`, `DEVICE_AUTHORIZATION_ERROR_CODES`, `EMAIL_OTP_ERROR_CODES`, `GENERIC_OAUTH_ERROR_CODES`, `HAVE_I_BEEN_PWNED_ERROR_CODES`, `MULTI_SESSION_ERROR_CODES`, `ORGANIZATION_ERROR_CODES` and `PHONE_NUMBER_ERROR_CODES`. `GENERIC_OAUTH_ERROR_CODES` and `HAVE_I_BEEN_PWNED_ERROR_CODES` are also exported from `@entro314labs/entro-auth/client/plugins`, since those plugins have no client plugin.
  - The device authorization, DBSC and SSO client plugins carry `$ERROR_CODES` and export their codes (`SSO_ERROR_CODES` and `SAML_ERROR_CODES` from `@entro314labs/entro-auth-sso/client`). The SSO server plugin carries `$ERROR_CODES` too.
  - The Sign-In With Ethereum plugin declares the codes it already answered with as `SIWE_ERROR_CODES`, from `plugins/siwe` and the client entry, and `siweClient()` carries them.
  - Codes that were answered but not declared are declared with the same message and status: `ORGANIZATION_DELETION_DISABLED` (organization), `FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE` (two-factor) and `RATE_LIMITED` (API key).
  - The multi-session plugin's `ERROR_CODES` export still works and is deprecated: import `MULTI_SESSION_ERROR_CODES`.
  - The i18n packs translate the SIWE, DBSC and OpsisID codes and the three newly declared ones in all 23 languages, 334 messages a language, which covers every exported code except the agent auth plugin's (its errors carry no `code`). The new translations were machine-translated and not reviewed by native speakers.

  Packages: `api-key`, `dbsc`, `entro-auth`, `i18n`, `sso`

- 84ec73f: Listing API keys with a single database storage backend now pages in the database, so `total` is the matching count instead of being capped by the adapter's default `findMany` limit of 100.

  Packages: `api-key`

- 54a38b5: On Cloudflare Workers, a write to an API key reference list in secondary storage no longer hangs when an earlier request for the same reference ID ended without releasing its lock. A writer now stops waiting five seconds after it reaches the front of the queue and proceeds. If the earlier writer was only slow, the two writes can overlap and one update to the list can be lost.

  Packages: `api-key`

- c37eea6: Fixes to verification storage, usernames and the OAuth provider.
  
  - Email OTP and phone number keep one code per identifier, a resent code survives a wrong guess written back at the same moment, and no code is handed out when a `verification` database hook kept it from being stored. The same holds for password reset, email change, magic link, one-time token, SIWE, passkey and SSO domain-verification records.
  - Session tokens no longer appear in errors logged for a failing secondary storage.
  - Organization: a dynamic role name that is not a single role (one with a comma, for example) is refused with `INVALID_ROLE_NAME`.
  - One Tap accepts the documented `disableSignUp` option.
  - A function default of a field marked `input: false` is resolved even when the request sends a value for it.
  - A unique violation is read from the driver's own code, not from the text of another driver error, and after-commit hooks work across two copies of core.
  - SSO counts a user's providers when it enforces the registration cap.
  - OAuth provider: a realm on the Basic challenge, `invalid_client` for a client ID with characters RFC 6749 does not allow, wrapped unique violations on resources, and overlapping JWKS and client-metadata refreshes that keep the newer result.

  Packages: `api-key`, `cimd`, `core`, `entro-auth`, `oauth-provider`, `passkey`, `sso`

- 0e3b9c6: The Node.js adapter passes each `Set-Cookie` header to the response as the `Response` holds it, instead of re-splitting a comma-joined header, and no longer depends on `set-cookie-parser`.

  Packages: `call`

- 6ea3872: The OpenAPI document that the call package's router generates is titled "Entro Auth". It carried the name of the project the package was vendored from.

  Packages: `call`

- e067acc: Let the CapyDB database adapter and the K/V storage be installed one without the other. `@capydb/drizzle`, `drizzle-orm` and `postgres` are now optional peer dependencies, as `@capydb/kv` and `@upstash/redis` already were, so a project that only uses `@entro314labs/entro-auth-capydb/kv` beside another database is not asked for the database packages.

  Packages: `capydb`

- a614478: When `baseURL` ends in `/`, the approval link sent to the user and the advertised `backchannel_authentication_endpoint` no longer contain a double slash.

  Packages: `ciba`

- a136236: `/oauth2/bc-authorize` now answers `invalid_client` with status 401 and a `WWW-Authenticate` challenge, as CIBA §13 requires, instead of 400 when the client sent no credentials, used body credentials, or named no client. A request with no `client_id` now answers `invalid_client` instead of `invalid_request`. The description is unchanged.

  Packages: `ciba`

- c37eea6: CIBA now works on databases that reject `null` in list columns, such as Prisma on PostgreSQL, CockroachDB, and MongoDB. Backchannel authentication requests without `acr_values` or `resource`, and approvals that state no authentication methods, previously failed with a server error. ID tokens for those approvals carry no `amr` claim.

  Packages: `ciba`

- ef8cf42: CIBA ping mode now checks the stored `backchannel_client_notification_endpoint` again, and resolves its host name, before each ping. If the host resolves to a loopback, private, link-local, or other address that is not publicly routable, or the lookup fails, the server skips the ping and logs a warning. The decision is kept, and the client can still poll the token endpoint. Registration only checked the host name as written, so a public-looking name could still resolve to an internal address. The ping cannot be pinned to the address that was checked, so restrict outbound network access where you need a strict guarantee. On runtimes with no working DNS lookup, such as Cloudflare Workers, only the host name check applies. Clients whose endpoint resolves only to public addresses are unaffected. An endpoint whose origin is listed in `trustedOrigins` at initialization skips the lookup, so a client on an internal network keeps receiving pings.

  Packages: `ciba`

- ef8cf42: CIBA clients can now receive ping notifications from providers running on Cloudflare Workers. The provider sends the notification only to the registered endpoint and treats a redirect as a failed delivery.

  Packages: `ciba`

- 6dfa6f9: The Node metadata transport now rejects the fetch when the connection to the metadata host fails at once, for example when the server has no route to the host's address family. On some Node releases this failure previously raised an uncaught exception that ended the process.

  Packages: `cimd`

- e1aa7a4: `cimd()` no longer fails when its `init()` runs more than once for the same `oauthProvider()` instance, such as when two `entroAuth()` instances share the same plugin objects. Before, the second run stopped startup with a duplicate client discovery error.

  Packages: `cimd`

- 59153f9: The CLI can be run with `pnpm dlx`. Its commands were `@entro314labs/entro-auth` (a package name, not a command name) and `auth`, so `pnpm dlx @entro314labs/entro-auth-cli generate` stopped with `ERR_PNPM_DLX_MULTIPLE_BINS`. They are now `entro-auth`, `entro-auth-cli` and `auth`.

  Packages: `cli`

- 27a54bd: `generate` says so when it cannot reach the database. For the built-in Kysely adapter the command compares your schema with the live database; when the connection failed it printed the driver's bare error (an empty message for a refused connection) and a stack. It now names the failure, explains why the database has to be reachable, writes no file and exits with 1.

  Packages: `cli`

- 6a4d3bd: `auth info` now redacts secrets written in snake_case, kebab-case or uppercase (such as `api_key`), plural names like `authTokens`, private key passphrases, and values nested under a secret such as a private key JWK.

  Packages: `cli`

- 7374b41: `init` now recognizes TanStack Start and SolidStart projects by their current package names (`@tanstack/react-start`, `@tanstack/solid-start` and `@solidjs/start`) and writes their route handler. TanStack Start with Solid gets a handler that imports `@tanstack/solid-router` and a Solid auth client. The SolidStart handler is now proposed at `src/routes/api/auth/[...auth].ts`.

  Packages: `cli`

- 7374b41: `init` no longer overwrites an auth config the project already has. When it finds one in a usual location (such as `lib/auth.ts` or `src/lib/auth.ts`), it leaves the file as it is, says so, and skips the database, email and password, and social provider steps that only fed a new config. Before, it replaced the file with a newly generated one, so the existing providers, plugins and database settings were lost.

  Packages: `cli`

- 7374b41: `init` writes a working handler for the Next.js Pages Router. A handler under `pages/` now mounts `toNodeHandler` with Next's body parser turned off, as the Next.js guide shows. Before, it got the App Router handler, which does not work in a Pages Router API route.

  Packages: `cli`

- 7374b41: `init` no longer ends by offering to open an onboarding page on a hosted dashboard unrelated to Entro Auth.

  Packages: `cli`

- 2c4874c: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.

  Packages: `cli`, `drizzle-adapter`

- f4b3884: The CLI loads a config that imports `server-only` or `client-only`, or imports a module of the application that does. It used to stop and ask for the import to be taken out first, which a Next.js application cannot do for the modules its config depends on.

  Packages: `cli`

- 5ee1a1b: Error messages, the error page and the CLI link to `https://auth.entro314.com`. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.

  Packages: `cli`, `core`, `drizzle-adapter`, `entro-auth`

- de25385: When the verifier allows the DPoP proof's algorithm, a proof whose header JWK contains an ML-DSA (`AKP`) private seed (`priv`) now returns `invalid_dpop_proof` with "DPoP proof jwk must not contain private key material". Client registration and key rotation already rejected `AKP` keys; a key that carries `priv` now gets the private key error instead of the unsupported key error.

  Packages: `core`, `oauth-provider`

- 58cdcad: `verifyPassword` from `@entro314labs/entro-auth-core/utils/password` compares the derived key with the stored one in constant time (`timingSafeEqual` on Node.js and Cloudflare Workers, a constant-time loop elsewhere), so how long a check takes no longer depends on how much of the stored hash matches.

  Packages: `core`

- 3d49f34: `rsa.importKey` from `@entro314labs/entro-auth-core/utils/rsa` imports a JWK marked `ext: false` as a non-extractable key; before, every imported key was extractable.

  Packages: `core`

- f165c71: After-commit hooks queued with `onError` now still run when an earlier queued hook throws.

  Packages: `core`

- f91ae71: `@entro314labs/entro-auth-core` now asks for `jose` 6.2.18 or later as a peer, the version it is built and tested with.

  Packages: `core`

- 0b21ba8: The `database` option is typed in an application that does not have Bun's types. Its type imported `Database` from `bun:sqlite` and `DatabaseSync` from `node:sqlite`; where either did not resolve, which is any application without `@types/bun`, the whole option became an error type: `database: 42` compiled, and a type-aware linter reported every use of the option as unsafe. The two are now described by the members Entro Auth reads (`BunSqliteDatabase`, `NodeSqliteDatabase`, exported beside `D1Database`), and a Bun or `node:sqlite` database is passed as before. An application that passed a value outside the documented ones may see a type error where it saw none; nothing changes at run time.

  Packages: `core`, `kysely-adapter`

- 42c936c: Deleting a user no longer reports success when a database read fails, a `user.delete.before` hook vetoes the delete, or the database skips it without an error. A failed read now surfaces as an error. A veto or a skipped delete answers `FAILED_TO_DELETE_USER` and keeps the user's sessions and accounts, on databases with transactions for a skipped delete. `user.delete.before` now runs before the session and account deletes.

  Packages: `core`, `entro-auth`, `i18n`

- 1f0fd97: Accept UUID versions 1 to 8 for a row created with `forceAllowId`. A version 7 id, which databases hand out, was replaced with a new one.

  Packages: `core`

- 42c936c: Revoking all of a user's sessions now fails when `secondaryStorage` cannot clean up the cached sessions, after the remaining delete hooks have run. Previously the call reported success, and the cached sessions could keep working until they expired.

  Packages: `core`, `entro-auth`

- 307a0d7: Fixed the Drizzle schema check being dropped when a project resolves two copies of `@entro314labs/entro-auth-core`, for example one per `better-call` peer version. Schema checks registered by an adapter are now visible to every copy that includes this fix.

  Packages: `core`

- c37eea6: `InternalAdapter.updateVerificationByIdentifier` is now typed as returning `Promise<Verification | null>`. It resolves to `null` when a `verification.update.before` database hook returns `false` or when no value is stored for the identifier. Before, the type said it always returned a record, and with secondary storage only it returned the update input even when nothing was stored.
  
  Plugins that read the result now need to handle `null`, which means a hook blocked the update or the value is gone. TypeScript reports an error where the result is used without a check.

  Packages: `core`

- b7ad7cc: The admin plugin now refuses the sessions of a banned user at their next lookup, through `validateSession`, instead of only stopping new sign-ins.
  
  A ban written to the user without `banUser` (which also revokes sessions), and a call made through `auth.api.$asUser`, no longer get through while the ban lasts; a ban whose `banExpires` has passed no longer counts, as at sign-in. The check reads the copy of the user that comes with the session and costs no query, so with the cookie cache on, a cached copy written before the ban is accepted until it expires (`session.cookieCache.maxAge`), as a revoked session is.

  Packages: `entro-auth`

- 6eeba93: `password.hash` from `auth.$context` no longer throws "No auth context found" outside a request when `haveIBeenPwned` is enabled, such as in a seed or migration script. Those passwords are hashed without a breach check, the same as on any path the plugin does not check.

  Packages: `entro-auth`

- f7b6ef1: The JWT plugin's JWKS endpoint no longer adds the configured `crv` to RSA keys.

  Packages: `entro-auth`

- cb0ba98: JWT plugin EdDSA and ECDSA keys created before v1.7.0 now keep their algorithm when `jwks.keyPairConfig.alg` changes, so signing no longer fails, tokens they signed keep verifying, and the JWKS endpoint labels them correctly.

  Packages: `entro-auth`

- 25b2a26: The JWT plugin can sign with ES384 (ECDSA on P-384), and OAuth provider resources accept it as `signingAlgorithm`.
  
  ID tokens signed with an ML-DSA key carry an `at_hash` computed with SHAKE256, as the OpenID Connect Token Hash Algorithms draft specifies, and ES384/PS384/RS384 use SHA-384. The `at_hash` for every other algorithm is unchanged.
  
  Custom key stores can omit the stored algorithm for P-384 and ML-DSA keys. The plugin reads it from the public key.

  Packages: `entro-auth`, `oauth-provider`

- 2d1c349: The JWT plugin now generates new `RS256` and `PS256` keys with a 3072-bit modulus instead of 2048-bit. Existing keys are unchanged, and `keyPairConfig.modulusLength` still sets the size.

  Packages: `entro-auth`

- 2ea4915: With `secondaryStorage`, sessions listed by the multi-session plugin now have `createdAt` and `updatedAt` as dates, as single session lookups already did. Before, these two fields came back as strings.

  Packages: `entro-auth`

- f920f75: Fixed a server memory leak where each Vue SSR render that called `useSession()`, `useSession(useFetch)` or a plugin hook on a shared auth client left a store listener behind. Long-running Nuxt servers no longer grow with every page render.

  Packages: `entro-auth`

- 42bf00b: `accountInfo({ query: { useAccountCookie: true } })` no longer fails with `[query] Invalid input` when called over HTTP, including from the client.

  Packages: `entro-auth`

- 32b7928: Write `twoFactorEnabled` from the admin plugin's `updateUser` under the account's two-factor claim. Turning it off now deletes the account's two-factor row, as `twoFactor.disable` does, and a request that arrives while the account is being changed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409). Turning it on discards a setup the account left unfinished and is refused with `TWO_FACTOR_NEEDS_A_SECOND_STEP` for an account that has neither sent codes nor a passkey to take the step with, since it could not sign in again. `twoFactorEnabled` has to be `true` or `false` there. The claim itself, `twoFactorClaim`, cannot be set through the admin plugin's `updateUser` or `createUser`.

  Packages: `entro-auth`

- 77f7fc3: Admin `updateUser` no longer rejects a user's unchanged username as already taken when the username plugin is enabled. Giving another user the acting admin's username now returns `USERNAME_IS_ALREADY_TAKEN` instead of a database error.

  Packages: `entro-auth`

- f165c71: Revoked sessions are now removed from secondary storage even when a database `after` hook throws during password reset or user deletion. Before, they could stay valid until they expired.

  Packages: `entro-auth`

- a7e4ca2: The captcha plugin sends the visitor's own address to the provider. It sent the address the rate limit uses, which for an IPv6 visitor is their /64 network, so a provider that compares `remoteip` with the address that solved the challenge refused IPv6 visitors. IPv4 visitors are unaffected.

  Packages: `entro-auth`

- c410921: Protecting an endpoint with the captcha plugin now protects the older name it still answers under. `/forget-password/email-otp`, the email code plugin's earlier name for `/email-otp/request-password-reset`, mailed password codes without a token when only the current name was listed in `endpoints`.

  Packages: `entro-auth`

- 4e9bc37: The Captcha plugin's client side has a Turnstile widget for a page of your own. `createTurnstileWidget(element, { siteKey })` from `client/plugins` loads Cloudflare's script once, renders the widget out of sight unless the visitor has to do something, and `take()` gives a fresh token as the request's headers, asking for the next one straight away. A failure rejects with a `code` (`CAPTCHA_WIDGET_FAILED`, `CAPTCHA_WIDGET_TIMEOUT`, `CAPTCHA_WIDGET_REMOVED`) for the form to put in its own words.

  Packages: `entro-auth`

- c03518f: The `error` of `authClient.$fetch` is typed with the server's `code` and `message`. It was `unknown` beyond `status` and `statusText`, though the body carries both, so a caller had to name an error type to read them. A call that names its own error type keeps it.

  Packages: `entro-auth`

- 36fa10e: The client's JSON parser prefixes its errors and warnings with `[entro-auth]` instead of `[better-json]`.

  Packages: `entro-auth`

- 71f8530: Stop a password set at an unverified sign-up from being inherited by whoever later verifies the address. With `requireEmailVerification` on, a sign-up for an address that already has an unverified account now compares the two passwords: if they differ, the account's pending password is removed, so the address's owner verifies an account with no password and sets one by resetting it; if they match, nothing changes. That sign-up is also sent the verification email a new sign-up gets, where it used to get none. Before this, someone could sign up with another person's address and their own password, and that password kept working once the owner verified the address. Accounts whose address is verified are not affected, and the response is the same as before.

  Packages: `entro-auth`

- ec0afde: Device clients that poll `/device/token` or `/oauth2/token` too soon after their device code expires now receive `expired_token` right away. Previously they received `slow_down` and learned that the code had expired only on a later poll.

  Packages: `entro-auth`

- 3cbe44f: Fix `/device/code` returning a 500 on a user or device code collision with the Drizzle adapter. The collision is now retried with a new code, as with the other adapters.

  Packages: `entro-auth`

- e28e5b3: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.

  Packages: `entro-auth`, `i18n`

- 5c98756: `account.encryptOAuthTokens` now encrypts the ID token too. ID tokens stored before this change still read as plain text.

  Packages: `entro-auth`

- c37eea6: The server-issued ID token nonce endpoint, which One Tap also uses, now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the nonce from being stored, instead of returning a nonce that sign-in would reject.

  Packages: `entro-auth`

- fb31a1d: Includes all fixes up to v1.7.19.

  Packages: `entro-auth`

- 116b55a: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.

  Packages: `entro-auth`, `i18n`

- 41f2d59: The JWT plugin's JWKS no longer gives a key minted for `keyPairConfigs` the curve of `keyPairConfig`. With `keyPairConfig: { alg: "EdDSA", crv: "Ed25519" }`, an RSA or ML-DSA key provisioned for a pinned `signingAlgorithm` was published with `crv: "Ed25519"`; it is now published without `crv`.

  Packages: `entro-auth`

- cf196d7: A token refused for its issuer or audience is logged at warn level, with the value it carries and the one the server expects. It was a debug line, so two processes given `baseURL` with and without a trailing slash refused each other's tokens with nothing in the logs. The JWT page now says that both claims are `baseURL` exactly as written.

  Packages: `entro-auth`

- 2c42f5c: `getJwt` drops its kept token when the client's session changes to another person or ends. A sign-in as somebody else in another tab made no request in this one, so the token went on naming the previous person until it ran out; an application had to call `forgetJwt()` itself on a session change.

  Packages: `entro-auth`

- a282ba7: The JWT client plugin keeps the token an application sends its own API. `authClient.getJwt()` answers the token asked from the session at `/token`, kept until shortly before it runs out (`renewBefore`, 30 seconds by default), with one request shared by calls made together. It answers `null` when nobody is signed in and throws when the server cannot be asked, so a failing server is not mistaken for being signed out. The kept token is dropped after any request of the client that changes something, and by `forgetJwt()`.

  Packages: `entro-auth`

- 6e8782e: `verifyJWT` again accepts a valid token when no base URL is resolved and `jwt.issuer` and `jwt.audience` are unset. It skips the issuer and audience checks and logs a warning, as documented, where jose 6.2.18 had started rejecting such tokens.

  Packages: `entro-auth`

- 8a56663: `listAccounts` returns the provider account in database-free mode on every server instance. Without a database the account lives in a signed cookie, and only the instance that handled the sign-in listed it; any other one, which on serverless is every later request, answered an empty list. The account comes back without its tokens, as a stored one does.

  Packages: `entro-auth`

- 1bca7f6: A field declared as a list of literals takes only a value from the list. `type: ["free", "paid"]` typed the field and nothing checked it, so a request could store any string in it through `/update-user` or sign-up. Such a value is now refused with 400 `VALIDATION_ERROR`; `null` and a missing value are as before. A value from a provider's `mapProfileToUser` or `getAccountFields` is held to the list too.

  Packages: `entro-auth`

- 07b5a5e: The declaration of an application that imports only `@entro314labs/entro-auth/minimal` no longer names types through the core package. Such an application built with `declaration: true`, but its declaration file read `import("@entro314labs/entro-auth-core").AuthContext` and three more, which a package that does not depend on the core cannot resolve: those types were `any` to whoever imported the declaration. The minimal entry now exports the core's types, so they are named through it.

  Packages: `entro-auth`

- b9b1290: The OpenAPI reference page shows Entro Auth's padlock mark as its favicon.

  Packages: `entro-auth`

- 8449373: Creating an organization runs `afterCreateOrganization` before `afterAddMember` and `afterCreateTeam`. The creator's membership, and the default team, were announced before the organization they belong to, so an application that mirrors them into its own tables had to make the organization row from the member hook. All three still run after every write, and each sees at least what it saw before.

  Packages: `entro-auth`

- c37eea6: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that was used or removed before the resend could extend its expiry. It sends a new code instead.

  Packages: `entro-auth`

- c37eea6: Email OTP and phone number OTP no longer send a code when a `verification.update.before` database hook blocks it from replacing an earlier code. Before, a send that overlapped an earlier one could deliver a code that was never stored, so it always failed with `INVALID_OTP`. The send now fails with `FAILED_TO_CREATE_VERIFICATION`, or returns the usual reply on endpoints that hide whether an account exists.

  Packages: `entro-auth`

- d1c8f6b: Sending a phone number or email OTP no longer fails with `Model "verification" not found in schema` when verification values are kept only in secondary storage. It failed with an adapter that looks a model up to choose the shape of an id; none of the adapters shipped here does, so this concerns an adapter of your own or a community one.

  Packages: `entro-auth`

- c37eea6: Phone number sign-in for an account with an unverified number now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the credential proof from being stored. Before, it sent a verification code that could not complete the sign-in.

  Packages: `entro-auth`

- 9ba968e: Stop allowed requests from extending the rate-limit window on memory and database storage. Steady traffic below `max` per `window`, such as polling `/get-session` or the device flow polling `/oauth2/token`, no longer gets a 429.

  Packages: `entro-auth`

- 3e24f34: The package's README shows its own version and download figures on npm. The badges named an unscoped `entro-auth`, which is not this package, and the version badge led to another package's page.

  Packages: `entro-auth`

- 8ca5e3a: No change to the code. Released again so that every package of this version is published under the `latest` tag by the one-step release script.

  Packages: `entro-auth`

- 4be672d: With verification kept only in secondary storage, a flow that reserves a verification value fails with the documented error that database-backed verification storage is required. An adapter that looks a model up to choose the shape of an id answered with its own error first; none of the adapters shipped here does.

  Packages: `entro-auth`

- 42c936c: `/revoke-session` and `/admin/revoke-user-session` no longer report success when the session survives, such as when a `session.delete.before` hook vetoes the delete or the database read before the delete fails.

  Packages: `entro-auth`

- 42c936c: A session cached in `secondaryStorage` without its user no longer breaks `getSession`. The user is now read from the database, where `getSession` previously failed for every request until the cached session expired.

  Packages: `entro-auth`

- 70df0c7: The Solid client works with Solid 2 as well as Solid 1 (peer range `^1.0.0 || ^2.0.0`). Solid 2 no longer has `solid-js/store`, which the client's store hook imported, so the hook now keeps the value in a signal, which both versions have. The accessor returns the store's value as before; it is replaced as a whole on each change rather than reconciled field by field. Tested against Solid 2; `@tanstack/solid-start` with Solid 2 is not.

  Packages: `entro-auth`

- 63ccba5: Without a database, `signOut()` now returns the provider logout URL with `id_token_hint` after a server restart, reading the ID token from the account cookie when `account.storeAccountCookie` is enabled.

  Packages: `entro-auth`

- 46105f1: `getTestInstance` keeps the `fetchOptions` a test passes in `clientOptions`, such as default headers. It replaced them with its own fetch implementation; it now adds that to them.

  Packages: `entro-auth`

- a3d96ca: Leave an account's backup codes as they are when a setup is started while two-factor is already on. `twoFactor.enable` then answers without `backupCodes`: the codes are neither replaced, so a setup that is left unfinished no longer invalidates the ones the person saved, nor shown a second time. Codes that were all used are replaced with `generateBackupCodes`. An account that holds none, such as one with only sent codes, is still given codes.

  Packages: `entro-auth`

- bb4580d: Entro Auth warns at start-up when two-factor holds provider sign-ins to the second step, a social provider is configured, and `/link-social` is in `disabledPaths`. In that configuration an account with two-factor on can never add a provider: one that is not linked yet is refused at sign-in, and linking from the account is the only other way.

  Packages: `entro-auth`

- fcb5f28: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.

  Packages: `entro-auth`, `iris`

- 46105f1: A provider sign-in finished through the OAuth proxy is held to the second step. The proxy completes the sign-in on its own endpoints (`/callback/:id/oauth-proxy` and the deprecated `/oauth-proxy-callback`), which the two-factor plugin's list of sign-in paths left out, so with the proxy in use an account with two-factor on was signed in by the provider alone.

  Packages: `entro-auth`

- abd45ee: Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Whether two-factor is on is read from the database, not from a session that may lag behind it, wherever a setup is started, finished or discarded. While it is off a row is an unfinished setup: `enable` starts it over and does not answer `TOTP_ALREADY_ENABLED`, and `verifyTotp` does not mark a setup that was replaced meanwhile. A call that answers 409 leaves nothing of its own stored: when new backup codes are asked for while a setup is being written, the setup stands and answers without `backupCodes`. `generateBackupCodes` reads whether two-factor is on from the database as well. A setup is finished once: a row that was proved and left behind with two-factor off is not turned on again by `verifyTotp`, which answers `TOTP_NOT_ENABLED`; `enable` starts over. A setup whose row was written although the write reported a failure is taken as the call's own.

  Packages: `entro-auth`

- a894a9d: Discard an authenticator app setup that was never finished when two-factor is turned on with a sent code. Its backup codes, which the account's owner may never have kept, no longer pass the second step. Whether two-factor is off is read from the database, and any row left while it is off is discarded, including rows from before they recorded whether the setup was finished.

  Packages: `entro-auth`

- c37eea6: `update.after` database hooks no longer run when an update matches no record. Before, they ran with `null`, although their type promises the updated record, so hooks that read a field, such as the Stripe plugin's user hook, could throw.

  Packages: `entro-auth`

- 7c0c022: The `username` plugin now checks usernames on `/update-user` against the session the endpoint resolved, so re-sending your own username with a bearer token no longer fails as already taken. Signed-out `/update-user` calls with a taken username now return 401 like other signed-out calls.

  Packages: `entro-auth`

- c37eea6: `verification.update` database hooks now run when verification values are kept in secondary storage, as `verification.create` hooks already did. With `verification.storeInDatabase`, secondary storage now changes only after the database update succeeds, so an update that a hook blocks or that finds no row leaves both stores with the same value.

  Packages: `entro-auth`

- 248019b: `auth.api.verifyJWT` throws when the signing keys cannot be read, where it answered `{ payload: null }`. A database that was away gave the same answer as a forged token, so a service that trusted it signed everybody out on a database fault. `null` now means only that the token was checked and refused; catch the error and answer it as a failure of your own.

  Packages: `entro-auth`

- a299121: The `verify-totp` call that finishes a two-factor setup now answers what is true afterwards. It answered the user with `twoFactorEnabled: false` and the token of the session it had just replaced, so a client that read the answer showed two-factor as off and held a token that no longer worked. The answer now carries the updated user and the new session's token.

  Packages: `entro-auth`

- 46271fc: A closed waitlist lets `auth.api.findOrCreateUser` make an account. The call has no HTTP route, so it is the application's own provisioning, as an administrator's `createUser` is, and it was refused for every new address. The account stays unverified. A sign-up made through `auth.api` is still held to the invitation. The endpoint carries `operationId: "findOrCreateUser"` for a hook of your own to tell it by.

  Packages: `entro-auth`

- ffbdc1d: The Expo client hands back why a provider sign-in or a link was refused. When the system browser returns to the app with `error` on the address, `signIn.social` and `linkSocial` resolve with it as `error` in their data, and `errorDescription` when the server gave one. Before, the app only saw that no session came back.

  Packages: `expo`

- 36fa10e: An "Invalid URL" error now carries the original `TypeError` as its `cause`.

  Packages: `fetch`

- c6c2131: The i18n plugin lists `better-call` as a peer dependency, and the OAuth provider lists `@standard-schema/spec` as a dependency. Their type declarations name types from those packages, so without the entry a strict install could not resolve them and the affected types (the plugin's hook handler, the issues passed to `onRequestValidationError`) fell back to `any`.

  Packages: `i18n`, `oauth-provider`

- b2bae89: Add a Greek locale (`el`) to the built-in translations.

  Packages: `i18n`

- c37eea6: The locale packs translate the organization plugin's new `INVALID_ROLE_NAME` code, which makes 295 messages a language.

  Packages: `i18n`

- 4904de5: A translated error keeps the rest of its body. The plugin rebuilt an endpoint's refusal from its code and message alone, so anything else it carried was lost in translation. All 23 locales have the new organization refusal.

  Packages: `i18n`

- 0693289: The Japanese, Korean and Thai wording of the "only owner of an organization" refusal reads more naturally. The three messages added in 1.8.0-rc.8 are translated in all 23 locales; none has been reviewed by a native speaker.

  Packages: `i18n`

- d16b5ff: A passkey the database refuses to delete is no longer left marked where the adapter runs transactions. The removal is announced before the delete so that a late delete cannot be missed, and an error could not tell a refused delete from one still on its way, so the passkey stayed marked and no other passkey of the account could be removed. The delete now runs in a transaction of its own: a statement refused inside it is rolled back, the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. Without transactions, and when the commit itself fails, the answer is `PASSKEY_REMOVAL_PENDING` as before.

  Packages: `i18n`, `passkey`

- c98032f: Every error the SSO plugin answers to an application's own client carries a code. 37 places gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in), so an application could tell one refusal from another only by its English wording. Each now has a `code` beside the same message and status: `SSO_PROVIDER_NOT_FOUND`, `SSO_PROVIDER_ACCESS_DENIED`, `SSO_PROVIDER_ALREADY_EXISTS`, `OIDC_CLIENT_SECRET_REQUIRED` and 26 more. The eleven a person using the application reads are declared in `SSO_ERROR_CODES` and translated in all 23 languages, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which a page looks up in the packs itself. The codes that name an option or a request field stay in English. A response body that was `{ message }` is now `{ code, message }`, and with the i18n plugin on the message of a declared code is the general one for that code.

  Packages: `i18n`, `sso`

- 921337e: The SSO plugin's errors on registering a provider and verifying a domain are translated. The nine codes it answers with as JSON there (`DOMAIN_VERIFIED`, `IDENTIFIER_TOO_LONG`, `NO_PENDING_VERIFICATION`, `DOMAIN_VERIFICATION_FAILED`, `INVALID_DOMAIN`, `SSO_PROVIDER_CHANGED`, `SSO_PROVIDER_MUTATION_REJECTED`, `SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH`, `SAML_INVALID_SP_METADATA`) are declared as `SSO_ERROR_CODES`, exported from `@entro314labs/entro-auth-sso`, and the i18n packs hold them in all 23 languages. No code or status changed. With the i18n plugin on, the message of these codes is the general one for the code, in English too, where a few said more (the domain that could not be verified). The codes of a rejected SAML response and of a failed user resolution stay as they were: they reach the browser as a redirect, where the application words the message.

  Packages: `i18n`, `sso`

- b2bae89: `loadAccountSecurity` takes `formatDevice`, which names a session from its browser and system. A session was always named in English ("Chrome on macOS"), which a translated account page could not change.

  Packages: `iris`

- 347e2d5: The SQLite, Bun SQLite, Node SQLite and D1 introspectors now follow Kysely 0.29's `DatabaseIntrospector`.
  
  - Every table they report carries `isForeign: false`.
  - They no longer implement `getMetadata()`, which Kysely 0.29 removed. On Kysely 0.28, call `getTables()` instead.

  Packages: `kysely-adapter`

- b1a012b: The memory adapter starts a table that was not listed as an empty one. `memoryAdapter({})` now works: a read, count, join or delete on a table the store did not name answered `Model user not found`, so an application's tests had to build the store from the schema first. A model the schema does not have is still refused.

  Packages: `memory-adapter`

- 1c6fead: A client's JWK Set can now hold keys the provider cannot use, such as ML-DSA keys next to RSA keys. The provider skips them instead of rejecting the client's registration, metadata document, or `private_key_jwt` assertions. A set with no usable key, or with any private key material, is still rejected.

  Packages: `oauth-provider`

- f5081f4: A rotated DPoP-bound refresh token presented without a valid proof for its key now gets `invalid_dpop_proof` and no longer revokes the user's other refresh tokens for the client.

  Packages: `oauth-provider`

- 24966cb: Discovery metadata now lists `none` in `revocation_endpoint_auth_methods_supported` whenever the token endpoint list includes it. `/oauth2/revoke` already accepted public clients sending only their `client_id`, but clients that follow RFC 8414 read the old list and concluded they could not revoke their own tokens.

  Packages: `oauth-provider`

- bb8d7c4: Client ID Metadata Document clients that declare a grant the server does not offer (such as Claude's enterprise `jwt-bearer` grant) can now register. Only documents sharing no grant with the server are refused.

  Packages: `oauth-provider`

- 3cbe44f: Fix Client ID Metadata Document registration treating a failed insert as a registration race when the query parameters in the wrapped error message contain words such as "duplicate". The original database error is now returned.

  Packages: `oauth-provider`

- c37eea6: Approving a device code through the consent page no longer fails with a server error on databases that reject `null` in list columns, such as Prisma with PostgreSQL or MongoDB, when no authentication methods are recorded.

  Packages: `oauth-provider`

- c37eea6: ID tokens leave out the `amr` claim when no authentication methods are recorded, instead of sending an empty list on databases that store list columns as empty arrays.

  Packages: `oauth-provider`

- 47db8c6: Refreshing a client registered from a metadata document writes through the guarded single-row primitive. The refresh updated the client with two `where` clauses (its id and the discovery it belongs to) and read the answer to learn whether the row was still there, which `update` does not promise for more than one clause: on an adapter that answers nothing there, such as Prisma, a refresh could report "client no longer exists" for a client that had just been updated. It now uses `incrementOne`, which answers the row or `null` on every adapter.

  Packages: `oauth-provider`

- 3653bd6: Fix `oauthProviderClient` requests without a body failing with a 415 error on pages with a signed OAuth query. The `oauth_query` body it adds is now sent as `application/json`.

  Packages: `oauth-provider`

- c750fc5: OAuth client updates can now remove a logout URI. Sending `backchannel_logout_uri: null` or `frontchannel_logout_uri: null` to `/oauth2/update-client` or `adminUpdateOAuthClient` clears the URI and its `*_session_required` flag, and the client stops receiving those logout notifications. Before, `null` was rejected and a registered logout URI could only be replaced.

  Packages: `oauth-provider`

- 034da07: An authorization request with an empty `scope` parameter no longer stores a consent for a scope named `""`. The consent endpoint now ignores empty entries in both the requested and the accepted scopes.

  Packages: `oauth-provider`

- bf97152: Revoking a refresh token, or replaying a rotated one, now retries the refresh-token family teardown when a delete fails, such as when it loses a MySQL deadlock to a concurrent refresh by the same client and user. The request still fails if all three attempts fail.

  Packages: `oauth-provider`

- 4cb674f: An authorization request survives a provider sign-in that is held to a second step. The request rode the provider's state to the callback, but a callback that ends without a session lands on the application's own page, which cannot send the signed query with the second step, so the person finished signing in and the client never got its code. The request is now kept in a signed cookie for ten minutes when a provider callback ends without a session, and the request that does create the session continues the authorization and clears it.

  Packages: `oauth-provider`

- 19e30f1: A token request that races with grant revocation now returns `invalid_grant` when a retry clears a database deadlock during token cleanup. Previously, the first failed delete returned HTTP 500.

  Packages: `oauth-provider`

- c37eea6: A token revocation that a `verification.create.before` hook keeps from being recorded now fails with `server_error`, and `onTokenRevoked` is no longer called for it. Before, `/oauth2/revoke` answered 200 while the token kept working, and every revocation reported the event. This covers revoking a JWT access token with `revocableJwtAccessTokens`, and every grant revocation: revoking a refresh token, replaying a refresh token or an authorization code, deleting a consent, and revoking a user's tokens on password reset, which happens when `emailAndPassword.revokeSessionsOnPasswordReset` is on and `revokeGrantsOnPasswordReset` is not `false`. A refresh token or consent whose revocation fails stays in place, so the request can be retried. A replay, or a password reset that revokes tokens, still deletes the grant's stored tokens before it fails. An authorization code whose reuse record a hook vetoes is now logged, because a replay of that code cannot revoke its grant.

  Packages: `oauth-provider`

- ba21f31: With `oauthTokenExchange()`, a client that exchanges its own DPoP-bound access token must now prove the same key, as it does for a refresh. It sends a DPoP proof signed by that key, or its `clientAuthentication` strategy returns that key as `confirmation`. The exchanged token stays bound to that key, and a request that does not prove it fails with `invalid_dpop_proof`. Exchanges by a resource server are unchanged: the exchanged token is bound to the resource server's own proof, or is a bearer token when it sends none and none is required.
  
  DPoP checks on an exchange now run before `allowExchange`. A request that fails them never reaches your policy.

  Packages: `oauth-provider`

- c37eea6: A pushed authorization request that a `verification.create.before` hook keeps from being stored now fails with `server_error` instead of returning a `request_uri` that cannot be used. If storing it on its first visit fails, the authorization request now fails with `invalid_request_uri` right away, instead of after login and consent.

  Packages: `oauth-provider`

- c1c19fe: A malformed `confirmation` from a `clientAuthentication` strategy, or one passed to `issueTokens` or `resolveConfirmation`, now fails the request with `server_error` instead of issuing a token. A confirmation must have exactly one member, `jkt` or `x5t#S256`, and its value must be a non-empty string. Before, a confirmation with both members produced a token that DPoP proofs treated as DPoP-bound only, which dropped its certificate binding.

  Packages: `oauth-provider`

- 868ba35: When a client exchanges its own access token with `oauthTokenExchange()`, and that token is bound by a mechanism other than DPoP, such as an mTLS certificate in `cnf["x5t#S256"]`, the client's `clientAuthentication` strategy must now return the same `confirmation`. Otherwise the exchange fails with `invalid_request`. DPoP-bound tokens, and exchanges by a service in the token's audience, are unchanged.

  Packages: `oauth-provider`

- 4f73936: `passkey({ registration: { algorithms } })` now refuses, when the plugin is created, a list that is empty, repeats an algorithm, names one SimpleWebAuthn cannot verify, or names ML-DSA on a runtime without it, instead of storing passkeys that can never sign in. ES384 (`-35`) is accepted.

  Packages: `passkey`

- e503289: Read the session from the database when a passkey is deleted or renamed. A session that was revoked could still change passkeys from a browser holding a cached cookie.

  Packages: `passkey`

- 70df0c7: The passkey plugin moves to `@simplewebauthn/server` 14. Its transport type is now `AuthenticatorTransport` (`"ble" | "hybrid" | "internal" | "nfc" | "usb"`); a client using `@simplewebauthn/browser` should move to 14 with it.

  Packages: `passkey`

- a820219: Raise `tldts` to 7.6, which carries a newer public suffix list for the domain checks.

  Packages: `sso`

## 1.8.0-rc.14

### Minor Changes

- 887fef2: `BetterCallError` is `EntroCallError`, the symbol that carries an `APIError`'s response headers is `Symbol.for("entro-call:api-error-headers")` (read it through the exported `kAPIErrorHeaderSymbol`), and the generated OpenAPI document's default description is "Entro Auth Open API".

  Packages: `call`

- 67f3ab7: Route paths follow rou3 1.0's patterns. A path with more than one `*`, `**`, `:name+` or `:name*` now throws when the router is created; use a regex group such as `/file-([^-]+)-([^-]+).png` to capture several parts. A bare `**` match puts its value under `params["0"]` (typed `string | undefined`); `params._` still carries it at runtime, but is now typed as an optional, deprecated `string | undefined`, so code that reads it as `string` no longer compiles.

  Packages: `call`

- 887fef2: The fetch client's exports carry Entro names: `betterFetch` is `entroFetch`, `BetterFetchError` is `EntroFetchError`, and the `BetterFetch*` types (`BetterFetchOption`, `BetterFetchPlugin`, `BetterFetchResponse`, `BetterFetch`) are `EntroFetch*`. Update imports from `@entro314labs/entro-auth-fetch`; the old names are gone.

  Packages: `fetch`

### Patch Changes

- @entro314labs/entro-auth-agent@1.8.0-rc.14

  Packages: `agent-cli`

- 67f3ab7: The Node.js adapter passes each `Set-Cookie` header to the response as the `Response` holds it, instead of re-splitting a comma-joined header, and no longer depends on `set-cookie-parser`.

  Packages: `call`

- 5812277: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.

  Packages: `cli`, `drizzle-adapter`

- 887fef2: The client's JSON parser prefixes its errors and warnings with `[entro-auth]` instead of `[better-json]`.

  Packages: `entro-auth`

- 21b2cd0: The OpenAPI reference page shows Entro Auth's padlock mark as its favicon.

  Packages: `entro-auth`

- 887fef2: An "Invalid URL" error now carries the original `TypeError` as its `cause`.

  Packages: `fetch`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.14

  Packages: `mcp`

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

  Packages: `agent`, `agent-auth`, `agent-cli`, `cli`

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

  Packages: `agent-auth`, `api-key`, `capydb`, `ciba`, `cimd`, `cli`, `cloudflare`, `core`, `drizzle-adapter`, `entro-auth`, `expo`, `i18n`, `iris`, `kysely-adapter`, `mcp`, `memory-adapter`, `oauth-provider`, `opsisid`, `passkey`, `sso`, `tanstack-start`, `test-utils`

- e57df15: The router, the fetch client and the crypto utilities are part of this repository now: `@entro314labs/entro-auth-call` and `@entro314labs/entro-auth-fetch` are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `betterFetch`, `createHash`, …).
  
  An application that imports one of the three packages by name has to import the new one instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

  Packages: `call`, `core`, `entro-auth`, `fetch`

- f3388cb: The JWT plugin signs with ML-DSA (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, RFC 9964), a post-quantum signature, in `keyPairConfig` or `keyPairConfigs`. Its keys are published in the JWKS with `kty: "AKP"`, and an OAuth provider resource can pin its tokens to one with `signingAlgorithm`. It needs a runtime whose Web Crypto API supports ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); on any other the plugin refuses to start.

  Packages: `entro-auth`, `oauth-provider`

- 5cf0547: The OAuth provider accepts ML-DSA client keys for `private_key_jwt` when its runtime can verify them (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag): an `AKP` key in `jwks` or at `jwks_uri` that names `ML-DSA-44`, `ML-DSA-65` or `ML-DSA-87` in `alg`. On those runtimes the metadata lists the three among the endpoints' signing algorithms; on any other, nothing changes.

  Packages: `oauth-provider`

- 5625e86: The passkey plugin takes `registration.algorithms`, the WebAuthn algorithm identifiers offered for a new passkey, most preferred first; a passkey made with any other is refused. Left unset, ML-DSA-44 (`-48`), a post-quantum signature, is offered first where the server runtime can verify it (Node.js 24.7.0 or later, Deno 2.8.2 or later), as since SimpleWebAuthn 14. Set `[-8, -7, -257]` to keep to the classical algorithms when sign-in may run on a runtime without ML-DSA.

  Packages: `passkey`

### Patch Changes

- 96a1a23: The OpenAPI document that the call package's router generates is titled "Entro Auth". It carried the name of the project the package was vendored from.

  Packages: `call`

- e57df15: Error messages, the error page and the CLI link to `https://auth.entro314.com`. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.

  Packages: `cli`, `core`, `drizzle-adapter`, `entro-auth`

- 4807a38: The JWT plugin's JWKS no longer gives a key minted for `keyPairConfigs` the curve of `keyPairConfig`. With `keyPairConfig: { alg: "EdDSA", crv: "Ed25519" }`, an RSA or ML-DSA key provisioned for a pinned `signingAlgorithm` was published with `crv: "Ed25519"`; it is now published without `crv`.

  Packages: `entro-auth`

## 1.8.0-rc.12

### Minor Changes

- e59eddc: `signUpHandlers` takes `credential: "passkey"`, for an account that has a passkey and no password. The form's details send a sign-in code, the code signs in, which creates the account, and the new `onCreatePasskey` adds a passkey from the last step of the Iris UI `SignupForm` block (its `credential="passkey"`). It needs `emailOTPClient` and `passkeyClient`. An address that already has an account is signed into it, and where that account has two-factor on, the code step says to sign in.

  Packages: `iris`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.12

  Packages: `capydb`

- 79ca663: Admin `updateUser` no longer rejects a user's unchanged username as already taken when the username plugin is enabled. Giving another user the acting admin's username now returns `USERNAME_IS_ALREADY_TAKEN` instead of a database error.

  Packages: `entro-auth`

- 0abf312: Sending a phone number or email OTP no longer fails with `Model "verification" not found in schema` when verification values are kept only in secondary storage. It failed with an adapter that looks a model up to choose the shape of an id; none of the adapters shipped here does, so this concerns an adapter of your own or a community one.

  Packages: `entro-auth`

- e39f5f6: The package's README shows its own version and download figures on npm. The badges named an unscoped `entro-auth`, which is not this package, and the version badge led to another package's page.

  Packages: `entro-auth`

- 4df164a: With verification kept only in secondary storage, a flow that reserves a verification value fails with the documented error that database-backed verification storage is required. An adapter that looks a model up to choose the shape of an id answered with its own error first; none of the adapters shipped here does.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.12
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.12
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.12
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.12

  Packages: `entro-auth`

- d552aca: Refreshing a client registered from a metadata document writes through the guarded single-row primitive. The refresh updated the client with two `where` clauses (its id and the discovery it belongs to) and read the answer to learn whether the row was still there, which `update` does not promise for more than one clause: on an adapter that answers nothing there, such as Prisma, a refresh could report "client no longer exists" for a client that had just been updated. It now uses `incrementOne`, which answers the row or `null` on every adapter.

  Packages: `oauth-provider`

## 1.8.0-rc.11

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.11

  Packages: `capydb`

- 77569b5: The declaration of an application that imports only `@entro314labs/entro-auth/minimal` no longer names types through the core package. Such an application built with `declaration: true`, but its declaration file read `import("@entro314labs/entro-auth-core").AuthContext` and three more, which a package that does not depend on the core cannot resolve: those types were `any` to whoever imported the declaration. The minimal entry now exports the core's types, so they are named through it.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.11
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.11
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.11
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.11

  Packages: `entro-auth`

- bb7fdf6: Every error the SSO plugin answers to an application's own client carries a code. 37 places gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in), so an application could tell one refusal from another only by its English wording. Each now has a `code` beside the same message and status: `SSO_PROVIDER_NOT_FOUND`, `SSO_PROVIDER_ACCESS_DENIED`, `SSO_PROVIDER_ALREADY_EXISTS`, `OIDC_CLIENT_SECRET_REQUIRED` and 26 more. The eleven a person using the application reads are declared in `SSO_ERROR_CODES` and translated in all 23 languages, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which a page looks up in the packs itself. The codes that name an option or a request field stay in English. A response body that was `{ message }` is now `{ code, message }`, and with the i18n plugin on the message of a declared code is the general one for that code.

  Packages: `i18n`, `sso`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.11

  Packages: `mcp`

## 1.8.0-rc.10

### Patch Changes

- cb6e12c: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

  Packages: `agent-auth`, `core`, `entro-auth`, `opsisid`, `passkey`

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.10

  Packages: `capydb`

- 213a2be: The `database` option is typed in an application that does not have Bun's types. Its type imported `Database` from `bun:sqlite` and `DatabaseSync` from `node:sqlite`; where either did not resolve, which is any application without `@types/bun`, the whole option became an error type: `database: 42` compiled, and a type-aware linter reported every use of the option as unsafe. The two are now described by the members Entro Auth reads (`BunSqliteDatabase`, `NodeSqliteDatabase`, exported beside `D1Database`), and a Bun or `node:sqlite` database is passed as before. An application that passed a value outside the documented ones may see a type error where it saw none; nothing changes at run time.

  Packages: `core`, `kysely-adapter`

- a138333: A field declared as a list of literals takes only a value from the list. `type: ["free", "paid"]` typed the field and nothing checked it, so a request could store any string in it through `/update-user` or sign-up. Such a value is now refused with 400 `VALIDATION_ERROR`; `null` and a missing value are as before. A value from a provider's `mapProfileToUser` or `getAccountFields` is held to the list too.

  Packages: `entro-auth`

- fb871f6: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.

  Packages: `entro-auth`, `iris`

- c4996df: The SSO plugin's errors on registering a provider and verifying a domain are translated. The nine codes it answers with as JSON there (`DOMAIN_VERIFIED`, `IDENTIFIER_TOO_LONG`, `NO_PENDING_VERIFICATION`, `DOMAIN_VERIFICATION_FAILED`, `INVALID_DOMAIN`, `SSO_PROVIDER_CHANGED`, `SSO_PROVIDER_MUTATION_REJECTED`, `SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH`, `SAML_INVALID_SP_METADATA`) are declared as `SSO_ERROR_CODES`, exported from `@entro314labs/entro-auth-sso`, and the i18n packs hold them in all 23 languages. No code or status changed. With the i18n plugin on, the message of these codes is the general one for the code, in English too, where a few said more (the domain that could not be verified). The codes of a rejected SAML response and of a failed user resolution stay as they were: they reach the browser as a redirect, where the application words the message.

  Packages: `i18n`, `sso`

- 72d3235: An authorization request survives a provider sign-in that is held to a second step. The request rode the provider's state to the callback, but a callback that ends without a session lands on the application's own page, which cannot send the signed query with the second step, so the person finished signing in and the client never got its code. The request is now kept in a signed cookie for ten minutes when a provider callback ends without a session, and the request that does create the session continues the authorization and clears it.

  Packages: `oauth-provider`

## 1.8.0-rc.9

### Minor Changes

- ba6b3bc: `accountSecurityHandlers` can delete the account. Name the `delete-account` section and the handlers gain `onDeleteAccount`, for the new delete section of the Iris UI `AccountSecurity` block. Where the server holds the deletion of an organization's only owner, the first call answers the organizations; the block asks, and the second call records the acknowledgement and deletes. `onAccountDeleted` is called once the account is gone, and `deletedCallbackURL` is where an emailed confirmation link lands. The contract gains `DeleteAccountResult` and `OwnedOrganization`.

  Packages: `iris`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.9

  Packages: `capydb`

- 2817297: A closed waitlist lets `auth.api.findOrCreateUser` make an account. The call has no HTTP route, so it is the application's own provisioning, as an administrator's `createUser` is, and it was refused for every new address. The account stays unverified. A sign-up made through `auth.api` is still held to the invitation. The endpoint carries `operationId: "findOrCreateUser"` for a hook of your own to tell it by.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.9
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.9
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.9
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.9

  Packages: `entro-auth`

- 21c2685: The Japanese, Korean and Thai wording of the "only owner of an organization" refusal reads more naturally. The three messages added in 1.8.0-rc.8 are translated in all 23 locales; none has been reviewed by a native speaker.

  Packages: `i18n`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.9

  Packages: `mcp`

## 1.8.0-rc.8

### Minor Changes

- 8ae4f47: `emailAndPassword.allowSetPassword` serves `POST /set-password`: a first password for an account that has none, from a fresh session. `setPassword` stays server-only, so an account screen had to go through a route of the application's own. The new route is off by default, refuses a session older than `session.freshAge` and an account that already has a password, and is held to the password length limits, the Have I Been Pwned check and the rate limit of the other password routes.

  Packages: `core`, `entro-auth`

- 7c29379: `user.imageValidator` decides which addresses a profile picture may have. A signed-in person could set `image` to any address through `/update-user`, which breaks a page that renders it through an image optimizer with an allow-list. It takes a Standard Schema: a request that sets a refused picture is answered 400 `VALIDATION_ERROR`, and a refused picture from a provider is left out while the sign-in goes on. Nothing changes without the option.

  Packages: `core`, `entro-auth`

- ae332d0: An `accountEvents` plugin tells another service when a session ends or an account is deleted. Each event is one signed POST (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`), so a backend that exchanged a token from here for a session of its own can end that session too. A delivery the receiver does not take is logged and never fails the request that caused it.

  Packages: `entro-auth`

- fc4de49: The `additionalEmails` plugin lets an account hold more verified addresses than the one it signs in with. An application that decided a claim by any address a person had proven could only check the one. An address is added by a code sent to it, belongs to one account at most, and is never read by sign-in, password reset or provider linking. `auth.api.listVerifiedEmails` returns an account's proven addresses for server code. When an account's sign-in address is verified, that address is taken off any other account that held it as an additional one.

  Packages: `entro-auth`

- 8fe0c2c: An invitation that ran out is listed as `"expired"`. `listInvitations` reported it as `"pending"` for ever, and `listUserInvitations` offered the invited person one they could no longer accept; that list now leaves it out. The status is worked out when the list is read and the stored status stays `"pending"`. `getFullOrganization` reports it the same way. `InvitationStatus` gains `"expired"`, so a `switch` over an invitation's status that had to be exhaustive needs the new case.

  Packages: `entro-auth`

- 12be881: `organization({ confirmSoleOwnerDeletion: true })` holds the deletion of an account that is an organization's only owner. Leaving, removal and demotion were refused for the last holder of the creator role, and deleting the account went round all three. With the option, `deleteUser` and its emailed link answer 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` with the organizations, until the person accepts each through `organization.acknowledgeSoleOwnerDeletion`. Off by default.

  Packages: `entro-auth`

- f7392b7: The `outbox` plugin keeps work that follows something the library did until it is done. A hook that failed after the library's write left the two sides apart, and could not say so without failing a request that had succeeded. `auth.api.enqueueOutboxEvent` records an event under an idempotency key, a handler does the work after the response, a failure is retried with a growing wait, and `auth.api.deliverOutbox` runs the retries from a schedule. With it, `accountEvents` sends a refused delivery again under the same `webhook-id`. Events are delivered at least once and in no order; without a database a handler is called once and nothing is kept.

  Packages: `entro-auth`

- 3ee35de: Going back to a provider that is already linked no longer needs a fresh session. Asking for more scopes goes through `linkSocial`, which wants a session that signed in recently, so a person granting one more permission was sent to sign in again. For a provider the account already has exactly one link to, the request is let through and bound to that account: if the provider comes back with another account, or the account was unlinked meanwhile, the callback refuses with the new `account_does_not_match` and changes nothing. Linking a provider that is not linked, a second account of the same provider, and linking with an `idToken` need a fresh session as before.

  Packages: `entro-auth`

- 3235928: Server code can read the user directory and provision an account through `auth.api`: `findUserById`, `findUserByEmail`, `findUsers`, `countUsers` and `findOrCreateUser`. They have no HTTP route. An application that only needed "list my users" or "the account under this address, made if missing" had to take the admin plugin or reach into `$context.internalAdapter`. `findOrCreateUser` survives two calls at once for the same new address, never marks the address verified, and passes on a refusal from `validateUserInfo`, a `user.create.before` hook or the waitlist.

  Packages: `entro-auth`

- 94e1f84: The page's language reaches the server and the mail with one setting. `i18nClient({ locale })` sends the language the page is in with every request as `Accept-Language`, so the default `"header"` strategy follows the page where it followed the browser. `currentLocale()` returns the locale the plugin resolved for the request being handled, for a mail callback to write in the same language without working it out again.

  Packages: `i18n`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.8

  Packages: `capydb`

- f61fac7: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.

  Packages: `entro-auth`, `i18n`

- 6dcf9ef: A token refused for its issuer or audience is logged at warn level, with the value it carries and the one the server expects. It was a debug line, so two processes given `baseURL` with and without a trailing slash refused each other's tokens with nothing in the logs. The JWT page now says that both claims are `baseURL` exactly as written.

  Packages: `entro-auth`

- b518971: `getJwt` drops its kept token when the client's session changes to another person or ends. A sign-in as somebody else in another tab made no request in this one, so the token went on naming the previous person until it ran out; an application had to call `forgetJwt()` itself on a session change.

  Packages: `entro-auth`

- 642ae31: `listAccounts` returns the provider account in database-free mode on every server instance. Without a database the account lives in a signed cookie, and only the instance that handled the sign-in listed it; any other one, which on serverless is every later request, answered an empty list. The account comes back without its tokens, as a stored one does.

  Packages: `entro-auth`

- de82968: Creating an organization runs `afterCreateOrganization` before `afterAddMember` and `afterCreateTeam`. The creator's membership, and the default team, were announced before the organization they belong to, so an application that mirrors them into its own tables had to make the organization row from the member hook. All three still run after every write, and each sees at least what it saw before.

  Packages: `entro-auth`

- 9e0a628: `auth.api.verifyJWT` throws when the signing keys cannot be read, where it answered `{ payload: null }`. A database that was away gave the same answer as a forged token, so a service that trusted it signed everybody out on a database fault. `null` now means only that the token was checked and refused; catch the error and answer it as a failure of your own.

  Packages: `entro-auth`

- 9d234f5: A translated error keeps the rest of its body. The plugin rebuilt an endpoint's refusal from its code and message alone, so anything else it carried was lost in translation. All 23 locales have the new organization refusal.

  Packages: `i18n`

- 769836e: A passkey the database refuses to delete is no longer left marked where the adapter runs transactions. The removal is announced before the delete so that a late delete cannot be missed, and an error could not tell a refused delete from one still on its way, so the passkey stayed marked and no other passkey of the account could be removed. The delete now runs in a transaction of its own: a statement refused inside it is rolled back, the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. Without transactions, and when the commit itself fails, the answer is `PASSKEY_REMOVAL_PENDING` as before.

  Packages: `i18n`, `passkey`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.8

  Packages: `mcp`

- 5c129b3: The memory adapter starts a table that was not listed as an empty one. `memoryAdapter({})` now works: a read, count, join or delete on a table the store did not name answered `Model user not found`, so an application's tests had to build the store from the schema first. A model the schema does not have is still refused.

  Packages: `memory-adapter`

## 1.8.0-rc.7

### Minor Changes

- 730438f: A `sessionHint` plugin keeps a cookie a page's script can read beside the session cookie, and `sessionHintClient` adds `authClient.hasSessionHint()`. A page that is the same for every visitor can ask for the session only where a browser was signed in, so a visitor who never signed in costs no `/get-session` request.

  Packages: `entro-auth`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.7

  Packages: `capydb`

- fcc3dc7: Protecting an endpoint with the captcha plugin now protects the older name it still answers under. `/forget-password/email-otp`, the email code plugin's earlier name for `/email-otp/request-password-reset`, mailed password codes without a token when only the current name was listed in `endpoints`.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.7
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.7
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.7
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.7

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.7

  Packages: `mcp`

## 1.8.0-rc.6

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.6

  Packages: `capydb`

- 88941a0: The Captcha plugin's client side has a Turnstile widget for a page of your own. `createTurnstileWidget(element, { siteKey })` from `client/plugins` loads Cloudflare's script once, renders the widget out of sight unless the visitor has to do something, and `take()` gives a fresh token as the request's headers, asking for the next one straight away. A failure rejects with a `code` (`CAPTCHA_WIDGET_FAILED`, `CAPTCHA_WIDGET_TIMEOUT`, `CAPTCHA_WIDGET_REMOVED`) for the form to put in its own words.

  Packages: `entro-auth`

- 826f1b9: The JWT client plugin keeps the token an application sends its own API. `authClient.getJwt()` answers the token asked from the session at `/token`, kept until shortly before it runs out (`renewBefore`, 30 seconds by default), with one request shared by calls made together. It answers `null` when nobody is signed in and throws when the server cannot be asked, so a failing server is not mistaken for being signed out. The kept token is dropped after any request of the client that changes something, and by `forgetJwt()`.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.6
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.6
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.6
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.6

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.6

  Packages: `mcp`

## 1.8.0-rc.5

### Minor Changes

- 1d1d95a: The Captcha plugin can serve a hosted challenge page for native apps. With `challengePage: { siteKey }` on a Cloudflare Turnstile configuration, `GET /captcha/challenge` answers a page that runs the widget and hands its token to the web view showing it; `readCaptchaChallengeMessage`, `CAPTCHA_CHALLENGE_PATH`, `CAPTCHA_CHALLENGE_RESET_SCRIPT` and `CAPTCHA_RESPONSE_HEADER` are exported from `client/plugins` for the app's side. Until now an app without a browser had no way to answer a captcha the server asked for.

  Packages: `entro-auth`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.5

  Packages: `capydb`

- eb6d25e: The CLI loads a config that imports `server-only` or `client-only`, or imports a module of the application that does. It used to stop and ask for the import to be taken out first, which a Next.js application cannot do for the modules its config depends on.

  Packages: `cli`

- @entro314labs/entro-auth-core@1.8.0-rc.5
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.5
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.5
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.5

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.5

  Packages: `mcp`

## 1.8.0-rc.4

### Minor Changes

- 3dad4b2: The Iris `AccountSecurity` handlers can ask "is it you?" with a code sent to the account's own address. Set `emailCode` in the options (the server needs the `emailOTP` plugin, the client `emailOTPClient`): `loadAccountSecurity` then lists `"email-code"` among `identityWays`, and `accountSecurityHandlers` adds `onSendIdentityCode`. It is the way an account without a password has, one made through a provider or with a passkey; such an account could only be shown the refusal before. Refresh your copy of the `AccountSecurity` block and of `lib/auth-flow` from Iris UI when you take this release, also if you do not set `emailCode`: `IdentityWay` has a member an older copy does not know, so the data of `loadAccountSecurity` no longer typechecks against it.

  Packages: `iris`

- cd70aed: New package for OpsisID, the EU identity verification service. `opsisidSignIn` is a Generic OAuth provider that signs people in with their country's eID through OpsisID's OpenID Connect provider; the app gets a subject that stays the same for the person and no personal data unless OpsisID granted a disclosure. The `opsisid()` plugin verifies a signed-in user (`/opsisid/verify`), naming the user in a pushed authorization request so they cannot verify as someone else, keeps each result in an `opsisidVerification` table, and records a reviewer's later decision from OpsisID's signed webhook (`/opsisid/webhook`).

  Packages: `opsisid`

- 67129a7: `androidPasskeyOrigin` and `androidAssetLinks` turn the SHA-256 fingerprint of an Android app's signing certificate into the two things passkeys in that app need: the `android:apk-key-hash:` origin for the plugin's `origin` list, and the statement to serve at `/.well-known/assetlinks.json`.

  Packages: `passkey`

- f86a6ea: The passkey client says when a prompt was closed, as opposed to failing. The errors of `addPasskey`, `signIn.passkey` and `verifySecondFactor` carry a `reason` of `"cancelled"` or `"already-registered"` when the browser's prompt ended that way, and `getPasskeyCeremonyEnd(error)` reads it. Their `code` is unchanged.

  Packages: `passkey`

- f3ced40: `passkeyClient({ ceremony })` runs the passkey ceremonies in a sheet of the app's own, so the client works where there is no `navigator.credentials`: a React Native app hands in the calls of its passkey module and uses `addPasskey`, `signIn.passkey` and `verifySecondFactor` as on the web. `passkeyCeremonyEnded` is what such a ceremony throws to say its sheet was closed. Tested against the server with a software authenticator; not run on a device.

  Packages: `passkey`

- 17c89a5: Removing a passkey now needs a fresh session, as adding one already did. `/passkey/delete-passkey` from a session that signed in longer ago than `session.freshAge` answers 403 `SESSION_NOT_FRESH`. Before, a stale session could take away a way in that it could not have added. Handle the refusal as for the other fresh-session routes: have the person prove who they are again, then repeat the request. The Iris `AccountSecurity` block already asks "is it you?" for it. An account that has neither a password nor two-factor can answer there only where the app offers a code by email (`emailCode`, with the `emailOTP` plugin); elsewhere it signs in again first.

  Packages: `passkey`

- d392e63: The passkey plugin can tell the browser where to offer a passkey first: `registration.hints` and `authentication.hints` on the server, and `hints` on the client's `addPasskey` and `signIn.passkey` for one call. With `["client-device"]` a desktop browser offers the device's own fingerprint reader before a phone or a security key. A hint orders the choices and removes none.

  Packages: `passkey`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.4

  Packages: `capydb`

- 72bbf12: `init` now recognizes TanStack Start and SolidStart projects by their current package names (`@tanstack/react-start`, `@tanstack/solid-start` and `@solidjs/start`) and writes their route handler. TanStack Start with Solid gets a handler that imports `@tanstack/solid-router` and a Solid auth client. The SolidStart handler is now proposed at `src/routes/api/auth/[...auth].ts`.

  Packages: `cli`

- 72bbf12: `init` no longer overwrites an auth config the project already has. When it finds one in a usual location (such as `lib/auth.ts` or `src/lib/auth.ts`), it leaves the file as it is, says so, and skips the database, email and password, and social provider steps that only fed a new config. Before, it replaced the file with a newly generated one, so the existing providers, plugins and database settings were lost.

  Packages: `cli`

- 72bbf12: `init` writes a working handler for the Next.js Pages Router. A handler under `pages/` now mounts `toNodeHandler` with Next's body parser turned off, as the Next.js guide shows. Before, it got the App Router handler, which does not work in a Pages Router API route.

  Packages: `cli`

- 72bbf12: `init` no longer ends by offering to open an onboarding page on a hosted dashboard unrelated to Entro Auth.

  Packages: `cli`

- 3e09550: Entro Auth warns at start-up when two-factor holds provider sign-ins to the second step, a social provider is configured, and `/link-social` is in `disabledPaths`. In that configuration an account with two-factor on can never add a provider: one that is not linked yet is refused at sign-in, and linking from the account is the only other way.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.4
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.4
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.4
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.4

  Packages: `entro-auth`

- 1fa107e: The Expo client hands back why a provider sign-in or a link was refused. When the system browser returns to the app with `error` on the address, `signIn.social` and `linkSocial` resolve with it as `error` in their data, and `errorDescription` when the server gave one. Before, the app only saw that no session came back.

  Packages: `expo`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.4

  Packages: `mcp`

## 1.8.0-rc.3

### Minor Changes

- dc83542: The Iris UI `AccountSecurity` block can answer `SESSION_NOT_FRESH` in place. A change the server refuses because the session signed in too long ago (connecting a provider, adding a passkey) now throws an `Error` named `IdentityRequired`; `loadAccountSecurity` answers `identityWays` (the password, or with two-factor on a passkey, the authenticator's code and a backup code) and `accountSecurityHandlers` answers `onConfirmIdentity`, which renews the session. With a copy of the block that has the two props, it asks "is it you?" in a dialog and makes the change again.
  
  Passing `onSessionNotFresh` keeps what happened before: it is called, the error keeps its plain name and the block does not ask. `loadAccountSecurity` now always answers `identityWays`, and reads the account's linked accounts for it when two-factor is off. The client needs `renewSession`, which every Entro Auth client has.

  Packages: `iris`

- dc83542: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`: where the browser lands when a provider refuses the sign-in or the connection, with the reason in `error`. They passed `callbackURL` only, so a refusal such as `PROVIDER_NOT_LINKED` or `email_does_not_match` landed on the server's own English error page.

  Packages: `iris`

- b771e19: A passkey used from a signed-in session of an account with two-factor on (`authClient.passkey.verifySecondFactor()`, with nothing left to set up) now renews the session, as a right code from an authenticator app does: a new token, the same session, fresh again. It answered success and left the session as it was, so an account whose second step is a passkey had no way to make a session fresh short of signing in again.
  
  A client that stores the session token itself must take the new one from the response.

  Packages: `passkey`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3

  Packages: `capydb`

- @entro314labs/entro-auth-core@1.8.0-rc.3
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth@1.8.0-rc.3

  Packages: `cli`

- @entro314labs/entro-auth-core@1.8.0-rc.3
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.3

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.3

  Packages: `mcp`

## 1.8.0-rc.2

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.2

  Packages: `capydb`

- No change to the code. Released again so that every package of this version is published under the `latest` tag by the one-step release script.

  Packages: `entro-auth`

- @entro314labs/entro-auth-core@1.8.0-rc.2
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.2
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.2
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.2

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.2

  Packages: `mcp`

## 1.8.0-rc.1

### Minor Changes

- 62ef843: With a server-side session store, generating two-factor backup codes now requires a session that is still active in the store, like the other sensitive routes, so sessions created from API keys with `enableSessionForAPIKeys` are refused.

  Packages: `entro-auth`

### Patch Changes

- 62ef843: Fixes to verification storage, usernames and the OAuth provider.
  
  - Email OTP and phone number keep one code per identifier, a resent code survives a wrong guess written back at the same moment, and no code is handed out when a `verification` database hook kept it from being stored. The same holds for password reset, email change, magic link, one-time token, SIWE, passkey and SSO domain-verification records.
  - Session tokens no longer appear in errors logged for a failing secondary storage.
  - Organization: a dynamic role name that is not a single role (one with a comma, for example) is refused with `INVALID_ROLE_NAME`.
  - One Tap accepts the documented `disableSignUp` option.
  - A function default of a field marked `input: false` is resolved even when the request sends a value for it.
  - A unique violation is read from the driver's own code, not from the text of another driver error, and after-commit hooks work across two copies of core.
  - SSO counts a user's providers when it enforces the registration cap.
  - OAuth provider: a realm on the Basic challenge, `invalid_client` for a client ID with characters RFC 6749 does not allow, wrapped unique violations on resources, and overlapping JWKS and client-metadata refreshes that keep the newer result.

  Packages: `api-key`, `cimd`, `core`, `entro-auth`, `oauth-provider`, `passkey`, `sso`

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.1

  Packages: `capydb`

- 62ef843: CIBA now works on databases that reject `null` in list columns, such as Prisma on PostgreSQL, CockroachDB, and MongoDB. Backchannel authentication requests without `acr_values` or `resource`, and approvals that state no authentication methods, previously failed with a server error. ID tokens for those approvals carry no `amr` claim.

  Packages: `ciba`

- 62ef843: `InternalAdapter.updateVerificationByIdentifier` is now typed as returning `Promise<Verification | null>`. It resolves to `null` when a `verification.update.before` database hook returns `false` or when no value is stored for the identifier. Before, the type said it always returned a record, and with secondary storage only it returned the update input even when nothing was stored.
  
  Plugins that read the result now need to handle `null`, which means a hook blocked the update or the value is gone. TypeScript reports an error where the result is used without a check.

  Packages: `core`

- 62ef843: The server-issued ID token nonce endpoint, which One Tap also uses, now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the nonce from being stored, instead of returning a nonce that sign-in would reject.

  Packages: `entro-auth`

- 62ef843: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that was used or removed before the resend could extend its expiry. It sends a new code instead.

  Packages: `entro-auth`

- 62ef843: Email OTP and phone number OTP no longer send a code when a `verification.update.before` database hook blocks it from replacing an earlier code. Before, a send that overlapped an earlier one could deliver a code that was never stored, so it always failed with `INVALID_OTP`. The send now fails with `FAILED_TO_CREATE_VERIFICATION`, or returns the usual reply on endpoints that hide whether an account exists.

  Packages: `entro-auth`

- 62ef843: Phone number sign-in for an account with an unverified number now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the credential proof from being stored. Before, it sent a verification code that could not complete the sign-in.

  Packages: `entro-auth`

- 62ef843: `update.after` database hooks no longer run when an update matches no record. Before, they ran with `null`, although their type promises the updated record, so hooks that read a field, such as the Stripe plugin's user hook, could throw.

  Packages: `entro-auth`

- 62ef843: `verification.update` database hooks now run when verification values are kept in secondary storage, as `verification.create` hooks already did. With `verification.storeInDatabase`, secondary storage now changes only after the database update succeeds, so an update that a hook blocks or that finds no row leaves both stores with the same value.

  Packages: `entro-auth`

- 62ef843: The locale packs translate the organization plugin's new `INVALID_ROLE_NAME` code, which makes 295 messages a language.

  Packages: `i18n`

- 62ef843: Approving a device code through the consent page no longer fails with a server error on databases that reject `null` in list columns, such as Prisma with PostgreSQL or MongoDB, when no authentication methods are recorded.

  Packages: `oauth-provider`

- 62ef843: ID tokens leave out the `amr` claim when no authentication methods are recorded, instead of sending an empty list on databases that store list columns as empty arrays.

  Packages: `oauth-provider`

- 62ef843: A token revocation that a `verification.create.before` hook keeps from being recorded now fails with `server_error`, and `onTokenRevoked` is no longer called for it. Before, `/oauth2/revoke` answered 200 while the token kept working, and every revocation reported the event. This covers revoking a JWT access token with `revocableJwtAccessTokens`, and every grant revocation: revoking a refresh token, replaying a refresh token or an authorization code, deleting a consent, and revoking a user's tokens on password reset, which happens when `emailAndPassword.revokeSessionsOnPasswordReset` is on and `revokeGrantsOnPasswordReset` is not `false`. A refresh token or consent whose revocation fails stays in place, so the request can be retried. A replay, or a password reset that revokes tokens, still deletes the grant's stored tokens before it fails. An authorization code whose reuse record a hook vetoes is now logged, because a replay of that code cannot revoke its grant.

  Packages: `oauth-provider`

- 62ef843: A pushed authorization request that a `verification.create.before` hook keeps from being stored now fails with `server_error` instead of returning a `request_uri` that cannot be used. If storing it on its first visit fails, the authorization request now fails with `invalid_request_uri` right away, instead of after login and consent.

  Packages: `oauth-provider`

- b770b15: Raise `tldts` to 7.6, which carries a newer public suffix list for the domain checks.

  Packages: `sso`

## 1.8.0-beta.15

### Minor Changes

- 4cf4177: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.

  Packages: `core`, `entro-auth`, `i18n`

- 318e8de: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.

  Packages: `core`, `entro-auth`, `i18n`

- 829cecc: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.

  Packages: `entro-auth`, `i18n`

- ef30781: Turning two-factor on or off no longer ends what was issued in the session. `twoFactor.enable` when it takes effect at once, the first authenticator or sent code that finishes a setup, a passkey that finishes one, and `twoFactor.disable` now renew the session that asked: a new token, the same id and expiry. Before, they ended it and started another, which cut off OAuth access tokens issued in it. `session.update` database hooks fire there now in place of `session.create` and `session.delete`, and the session keeps its expiry. `renewSessionAfterChange` is exported from the two-factor plugin for plugins that change an account's second step.

  Packages: `entro-auth`, `passkey`

- f3b8497: Add the `waitlist` plugin: invitation-only sign-up with a list of the people who asked. `authClient.waitlist.join({ email })` adds an address to the list and answers the same for any address. `inviteToWaitlist` invites one, on the list or not, through your `sendInvitation`; with `listWaitlist` and `removeFromWaitlist` it is callable from server code through `auth.api`, and over HTTP for the users your `canManage` lets through. `authClient.waitlist.acceptInvitation({ token })` opens the invitation in the browser, which may then create an account for the invited address in any way your application offers; a client without cookies sends the token in the `x-invitation-token` header, and a provider sign-in started from a native app carries the invitation to its callback. Every other request that would create an account is refused with `INVITATION_REQUIRED`; the rule is held where a user is created, so it covers every way in. `signUp: "open"` lets anyone sign up while the list goes on working. It adds a `waitlist` table: run the migration or regenerate your schema.

  Packages: `entro-auth`

- 1f9468d: The 23 locale packs translate every code the core and its plugins declare: the plugins in the main package, and passkey, API key and CIBA. That is 294 messages a language. They held the core's first 36 codes and those of two-factor and email OTP, so an organization, admin, phone number, username, passkey or API key error was answered in English. The SSO plugin's seven single-logout codes are in, and `SAML_ERROR_CODES` is exported from that package; its other errors carry no declared code and stay in English. The translations were not reviewed by native speakers.

  Packages: `i18n`, `sso`

- 7ef038f: Add `waitlistHandlers(client)`, the props that connect the Iris UI `Waitlist` block to the `waitlist` plugin, and `openInvitation(client, token)`, which opens an invitation on the page its link leads to and answers the invited address for `SignupForm`'s new `email` prop. The guide also shows passing what `secondFactorFromRedirect` answers to the `SignIn` block as `resume`, to finish a sign-in that came back held for the second step.

  Packages: `iris`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.15

  Packages: `capydb`

- da73cf4: The `error` of `authClient.$fetch` is typed with the server's `code` and `message`. It was `unknown` beyond `status` and `statusText`, though the body carries both, so a caller had to name an error type to read them. A call that names its own error type keeps it.

  Packages: `entro-auth`

- f30ca4e: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.

  Packages: `entro-auth`, `i18n`

- 4d567db: `getTestInstance` keeps the `fetchOptions` a test passes in `clientOptions`, such as default headers. It replaced them with its own fetch implementation; it now adds that to them.

  Packages: `entro-auth`

- 4d567db: A provider sign-in finished through the OAuth proxy is held to the second step. The proxy completes the sign-in on its own endpoints (`/callback/:id/oauth-proxy` and the deprecated `/oauth-proxy-callback`), which the two-factor plugin's list of sign-in paths left out, so with the proxy in use an account with two-factor on was signed in by the provider alone.

  Packages: `entro-auth`

- @entro314labs/entro-auth-oauth-provider@1.8.0-beta.15

  Packages: `mcp`

## 1.8.0-beta.14

### Minor Changes

- 463da57: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.

  Packages: `cli`, `entro-auth`

- b5e5e5e: The Apple provider signs its own client secret. Pass `signingKey: { teamId, keyId, privateKey }` (the contents of the `.p8` file) in place of `clientSecret`, and the secret Apple asks for is signed when a token request needs one, reused for a day, and signed again before it ends. An application no longer has to sign the JWT itself with `jose`, or replace it before Apple's six-month limit. A `clientSecret` passed in is still sent as it is.

  Packages: `core`, `entro-auth`

- daec86e: `internalAdapter.renewSession(token)` gives a live session a new token and makes it fresh, keeping its id and expiry. A plugin that has just had the person prove who they are can use it in place of creating a session and deleting the old one, which ends everything issued in the old session. It resolves null, and changes nothing, for a session that is unknown, expired or revoked, when another call renewed it first, or when a `session.update.before` hook refuses.

  Packages: `core`, `entro-auth`

- a27545c: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).

  Packages: `core`, `entro-auth`, `kysely-adapter`

- 5bc9bdb: Changing an account's email now needs a fresh session unless the current address confirms the change. `/change-email` without `sendChangeEmailConfirmation`, and `/email-otp/request-email-change` without `changeEmail.verifyCurrentEmail`, proved the change from the new address alone, so any live session, however old, could move the account to an address of its holder's choosing and reset the password from there. Those requests are now refused with `SESSION_NOT_FRESH` (403) when the session signed in longer ago than `session.freshAge`. Where the current address confirms, by link or by code, nothing changes.

  Packages: `entro-auth`

- 9925b2b: `/delete-user` now answers 403 `SESSION_NOT_FRESH` when no password is given and the session is not fresh. It answered 400 `SESSION_EXPIRED`, a code no other endpoint used for the same condition, so a client could not handle "sign in again first" in one place. A client that matched `SESSION_EXPIRED` on delete should match `SESSION_NOT_FRESH`. The `SESSION_EXPIRED` code stays defined, with its translations, but nothing in the library returns it any more.

  Packages: `entro-auth`

- 559ba46: `/link-social` now needs a fresh session. Linking a provider adds a way of signing in to the account, and until now any live session could start it, however long ago it signed in, while unlinking already wanted a fresh one. A session older than `session.freshAge` (one day by default) is refused with `SESSION_NOT_FRESH` (403); sign the user in again and retry. This includes a re-link that only asks an already linked provider for more scopes. `assertFreshSession` is exported from `@entro314labs/entro-auth/api` for endpoints that want the same check only some of the time.

  Packages: `entro-auth`

- f5ce0c0: An account screen can now list where the account is signed in, and sign one of those places out, without handling session tokens. `GET /list-devices` (`authClient.listDevices()`) returns the account's active sessions by id, with `current`, `userAgent`, `ipAddress` and their dates, and no token, so it takes any live session where `/list-sessions` needs a fresh one. `/revoke-session` now takes `{ id }` as well as `{ token }`; an id is looked up among the caller's own sessions, so another account's id does nothing.

  Packages: `entro-auth`

- f565f80: A signed-in user can make their session fresh again without signing in a second time. `POST /renew-session` (`authClient.renewSession({ password })`) takes the account's password, and the email OTP plugin adds `POST /email-otp/renew-session` (`authClient.emailOtp.renewSession({ otp })`) for a sign-in code sent to the account's own address. Both give the session a new token and keep its id and expiry, so what was issued in it stays valid, and both are rate limited as sign-in is.

  Packages: `entro-auth`

- 5a32f31: Two-factor now holds back every way of signing in, not only a password. An account with two-factor on could be signed in to with an emailed code, a magic link, a social or SSO provider, One Tap, Sign-In with Ethereum or a phone code without the second step, so control of the mailbox or of a provider account with the same verified address was enough. Those are held back by default. A method that answers in JSON answers `twoFactorRedirect`; one that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address, which the page there has to act on. `twoFactor({ enforceOn: "credentials" })` keeps the earlier scope. An application that gated those paths itself should remove its gate or set that option.

  Packages: `entro-auth`

- cd6e5d1: A second-factor code checked for a session that is already signed in now counts toward the account's lockout when it is wrong, and renews the session when it is right. `/two-factor/verify-totp`, `/two-factor/verify-otp` and `/two-factor/verify-backup-code` accepted such a request without counting failures, so a stolen session could guess the code with no limit but the rate limit. A right code from a signed-in session of an account with two-factor on now renews the session and answers with its new token, which gives such an account a step-up that does not need a second sign-in. It is the same session under a new token, so what was issued in it (an OAuth grant, for one) stays valid; the old token stops working, and a client that keeps the session token itself (a bearer token) must take the new one from the response.

  Packages: `entro-auth`

- 8e29b0b: With `allowPasswordless`, managing two-factor without a password now needs a fresh session. An account with no password could turn two-factor on or off, read the authenticator's key (`/two-factor/get-totp-uri`) and replace its backup codes from any live session, however long ago it signed in. Where no password is asked for, a session older than `session.freshAge` is now refused with `SESSION_NOT_FRESH` (403). An account with two-factor on gets a fresh session by checking a code (`verifyTotp`, `verifyOtp`, `verifyBackupCode`); others sign in again. Accounts that have a password are unchanged.

  Packages: `entro-auth`

- edd7646: A sign-in held back for two-factor that answers with a redirect names the steps the account can take: `twoFactorMethods=totp,otp` beside `twoFactorRedirect=true`, the same list a JSON answer carries. The Expo client's `signIn.social` passes it on as `twoFactorMethods` in its data.

  Packages: `entro-auth`, `expo`

- f565f80: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

  Packages: `entro-auth`, `i18n`

- 38fcf43: The Expo client has `getBearerToken()`: the stored session as the signed token the server's `bearer` plugin takes in an `Authorization` header (also with `requireSignature`), or `null` when signed out. An app whose own API takes `Authorization` no longer has to parse the string `getCookie()` returns, know both cookie names and decode the value.

  Packages: `expo`

- bd7c792: `signIn.social` in the Expo client reports a sign-in that was held back for two-factor: its data carries `twoFactorRedirect: true`, as a password sign-in's does, and the client keeps the cookie the second step is checked against. Before, the browser came back, nothing was stored that the app could read, and the person was left signed out with no prompt for a code.

  Packages: `expo`

- 67f6d74: The built-in locales translate the errors of the two-factor and email OTP plugins: a wrong or expired code, too many attempts, a locked account, and the two-factor setup refusals. They came back in English in all 23 languages, since the packs held core codes only.

  Packages: `i18n`

- eafe7fe: Locale detection matches a tag with a region the same way in every strategy: the dictionary for the exact tag when there is one (`pt-BR`), otherwise the one for its language (`fr-CA` or `fr_CA` uses `fr`). The cookie, session and callback strategies used to match only an exact key, so a cookie holding `el-GR` found nothing, and the header strategy could never reach a dictionary keyed by a full tag.

  Packages: `i18n`

- 19182e6: The sign-in handlers offer the second step for every way in. `onSecondFactor` and `onSendSecondFactor` came only with the `password` method, so a sign in by emailed code to an account with two-factor on was answered with a second step the block had no handler for. `secondFactorFromRedirect(address)` reads the mark a provider or sign-in link returns with when the account owes a second step, and answers what a handler would have.

  Packages: `iris`

- 33d56e6: The account security block keeps working after the session is a day old. Its `sessions` section read `/list-sessions`, which needs a fresh session, so `loadAccountSecurity` failed for a session past `session.freshAge`, and it put every session's token on the page. It now reads `/list-devices` and revokes by id: no token leaves the server, and a session of any age can load the page. The server needs this release of Entro Auth for those two endpoints.
  
  `accountSecurityHandlers` and `accountProfileHandlers` take `onSessionNotFresh`, called when the server refuses a change with `SESSION_NOT_FRESH` (connecting a provider, adding a passkey, changing the address), so the page can send the person to sign in again. The handler still throws the server's message for the block to show.

  Packages: `iris`

- 1882777: `mcp()` takes `resourceMetadata` to describe the server in its protected resource metadata document: `resource_name`, `resource_documentation`, `resource_policy_uri` and `resource_tos_uri`. The document the plugin serves had no way to carry them. The fields a client acts on (`resource`, `authorization_servers`, scopes and token rules) still come from the rest of the configuration.

  Packages: `mcp`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.14

  Packages: `capydb`

- 82c96de: `generate` says so when it cannot reach the database. For the built-in Kysely adapter the command compares your schema with the live database; when the connection failed it printed the driver's bare error (an empty message for a refused connection) and a stack. It now names the failure, explains why the database has to be reachable, writes no file and exits with 1.

  Packages: `cli`

- b019ec9: Stop a password set at an unverified sign-up from being inherited by whoever later verifies the address. With `requireEmailVerification` on, a sign-up for an address that already has an unverified account now compares the two passwords: if they differ, the account's pending password is removed, so the address's owner verifies an account with no password and sets one by resetting it; if they match, nothing changes. That sign-up is also sent the verification email a new sign-up gets, where it used to get none. Before this, someone could sign up with another person's address and their own password, and that password kept working once the owner verified the address. Accounts whose address is verified are not affected, and the response is the same as before.

  Packages: `entro-auth`

- 1b6db14: The Solid client works with Solid 2 as well as Solid 1 (peer range `^1.0.0 || ^2.0.0`). Solid 2 no longer has `solid-js/store`, which the client's store hook imported, so the hook now keeps the value in a signal, which both versions have. The accessor returns the store's value as before; it is replaced as a whole on each change rather than reconciled field by field. Tested against Solid 2; `@tanstack/solid-start` with Solid 2 is not.

  Packages: `entro-auth`

- b3aabf7: The i18n plugin lists `better-call` as a peer dependency, and the OAuth provider lists `@standard-schema/spec` as a dependency. Their type declarations name types from those packages, so without the entry a strict install could not resolve them and the affected types (the plugin's hook handler, the issues passed to `onRequestValidationError`) fell back to `any`.

  Packages: `i18n`, `oauth-provider`

- 1b6db14: The passkey plugin moves to `@simplewebauthn/server` 14. Its transport type is now `AuthenticatorTransport` (`"ble" | "hybrid" | "internal" | "nfc" | "usb"`); a client using `@simplewebauthn/browser` should move to 14 with it.

  Packages: `passkey`

## 1.8.0-beta.13

### Minor Changes

- 8205437: SAML now runs on samlify 2.15, which tightens the checks on signatures, logout messages and IdP metadata.
  
  - Login responses also go through samlify's new signature-placement, bearer subject-confirmation and session-lifetime checks. Entro Auth still checks `Audience`, `Destination` and `Recipient` itself, so `samlConfig.audience` and the default ACS URL keep working.
  - A LogoutRequest or LogoutResponse must name one of the SP metadata's `SingleLogoutService` locations as its `Destination`. Otherwise the SLO endpoint answers 400.
  - IdP signing certificates must be base64, optionally PEM-wrapped. A provider stored with any other `cert` value fails when Entro Auth builds its IdP.

  Packages: `sso`

### Patch Changes

- @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.13

  Packages: `capydb`

- 42f78cc: `@entro314labs/entro-auth-core` now asks for `jose` 6.2.18 or later as a peer, the version it is built and tested with.

  Packages: `core`

- a6c978b: `verifyJWT` again accepts a valid token when no base URL is resolved and `jwt.issuer` and `jwt.audience` are unset. It skips the issuer and audience checks and logs a warning, as documented, where jose 6.2.18 had started rejecting such tokens.

  Packages: `entro-auth`

- cfbea94: The SQLite, Bun SQLite, Node SQLite and D1 introspectors now follow Kysely 0.29's `DatabaseIntrospector`.
  
  - Every table they report carries `isForeign: false`.
  - They no longer implement `getMetadata()`, which Kysely 0.29 removed. On Kysely 0.28, call `getTables()` instead.

  Packages: `kysely-adapter`

- @entro314labs/entro-auth-oauth-provider@1.8.0-beta.13

  Packages: `mcp`
