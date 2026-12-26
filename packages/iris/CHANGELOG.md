# @entro314labs/entro-auth-iris

## 2.5.0

No changes in this release.

## 2.4.0

No changes in this release.

## 2.3.0

### Minor Changes

- 739a77b: A decided identity verification is now an account event, `identity.verification_decided`. The OpsisID plugin reports it when it stores a decision, from the person's return or from a reviewer's later webhook, once for each decision however often the webhook is delivered. `accountEvents` sends it to a receiver that subscribes to it, `auditLog` records it, and the `AuditLog` block's filter offers it. It carries the user's ID, the provider, its ID of the verification, the purpose, the outcome and the level, and nothing from the person's documents. Plugins report it with `reportAccountEvent` from `entro-auth/plugins`.
- 2cd005a: `auditLogHandlers` connects the Iris UI `AuditLog` block to `auditLogClient`. The block reads the log a page at a time through `onLoad`, with the event and date filters on the server, as the person signed in, an organization's owners and administrators, or an administrator. What the server leaves out for a reader stays out of the entry, and the names the reader may know are added to the IDs. `auditLogEventTypes` names the events the log records.
- 6fe914f: `loadScimTokens` and `scimTokensHandlers` connect the Iris UI `ScimTokens` block to the managed connection catalog of `@entro-auth/scim`, on the server: the SCIM base URL, each token's state, expiry and last use, a new token answered once, and revoking one. The first token creates the organization's connection and later ones are added to it.
- e34c0ef: `loadSsoConnections` and `ssoConnectionsHandlers` connect the Iris UI `SsoConnections` block to `ssoClient`: an organization's OpenID Connect and SAML providers, the app's own addresses to give the provider before a connection exists, the DNS records that prove its domains, and removing one. A refusal about one field of the form, such as an issuer the server does not trust, is thrown as a `FieldError` for that field, and nothing the handlers answer or load holds the client secret. The contract gains `FieldError` and `fieldError`.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

## 2.0.0

No changes in this release.

## 1.10.5

No changes in this release.

## 1.10.4

No changes in this release.

## 1.10.3

No changes in this release.

## 1.10.2

No changes in this release.

## 1.10.1

No changes in this release.

## 1.10.0

No changes in this release.

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

## 1.8.0

### Minor Changes

- 5fdf302: `accountSecurityHandlers` can delete the account. Name the `delete-account` section and the handlers gain `onDeleteAccount`, for the new delete section of the Iris UI `AccountSecurity` block. Where the server holds the deletion of an organization's only owner, the first call answers the organizations; the block asks, and the second call records the acknowledgement and deletes. `onAccountDeleted` is called once the account is gone, and `deletedCallbackURL` is where an emailed confirmation link lands. The contract gains `DeleteAccountResult` and `OwnedOrganization`.
- 5f2ec6c: Add `@entro314labs/entro-auth-iris`, the handlers that run the Iris UI auth blocks on an Entro Auth client. `signInHandlers(client, { methods })` returns the props of the `SignIn` block, and of the full-page `LoginCentered`, for the methods you name: emailed code, password (by email or username, with the reset email and the two-factor step), sign-in link, passkey and single sign-on. `signUpHandlers(client, options)` returns the props of the `SignupForm` block: create the account, confirm its address by link or by code, and single sign-on. `resetPasswordHandlers(client, token)` returns the props of the `ResetPassword` block, the page the reset email opens. `loadAccountProfile` and `accountProfileHandlers` back the `AccountProfile` block (name, address). `loadAccountSecurity` and `accountSecurityHandlers` load and change what the `AccountSecurity` block shows: password, two-factor (by authenticator app, or by passkey with `twoFactorMethods`), passkeys, sessions and connected accounts. `loadOrganizationMembers` and `organizationMembersHandlers` do the same for the `OrganizationMembers` block: members, roles and invitations. `loadOrganizations` and `organizationSwitcherHandlers` back the `OrganizationSwitcher`, and `accountProfileHandlers` takes `uploadPhoto` to change and remove the photo.
- 6c4b6a5: The Iris `AccountSecurity` handlers can ask "is it you?" with a code sent to the account's own address. Set `emailCode` in the options (the server needs the `emailOTP` plugin, the client `emailOTPClient`): `loadAccountSecurity` then lists `"email-code"` among `identityWays`, and `accountSecurityHandlers` adds `onSendIdentityCode`. It is the way an account without a password has, one made through a provider or with a passkey; such an account could only be shown the refusal before. Refresh your copy of the `AccountSecurity` block and of `lib/auth-flow` from Iris UI when you take this release, also if you do not set `emailCode`: `IdentityWay` has a member an older copy does not know, so the data of `loadAccountSecurity` no longer typechecks against it.
- 23c32c9: The Iris UI `AccountSecurity` block can answer `SESSION_NOT_FRESH` in place. A change the server refuses because the session signed in too long ago (connecting a provider, adding a passkey) now throws an `Error` named `IdentityRequired`; `loadAccountSecurity` answers `identityWays` (the password, or with two-factor on a passkey, the authenticator's code and a backup code) and `accountSecurityHandlers` answers `onConfirmIdentity`, which renews the session. With a copy of the block that has the two props, it asks "is it you?" in a dialog and makes the change again.
  
  Passing `onSessionNotFresh` keeps what happened before: it is called, the error keeps its plain name and the block does not ask. `loadAccountSecurity` now always answers `identityWays`, and reads the account's linked accounts for it when two-factor is off. The client needs `renewSession`, which every Entro Auth client has.
- a40a3b2: `signUpHandlers` takes `credential: "passkey"`, for an account that has a passkey and no password. The form's details send a sign-in code, the code signs in, which creates the account, and the new `onCreatePasskey` adds a passkey from the last step of the Iris UI `SignupForm` block (its `credential="passkey"`). It needs `emailOTPClient` and `passkeyClient`. An address that already has an account is signed into it, and where that account has two-factor on, the code step says to sign in.
- 23c32c9: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`: where the browser lands when a provider refuses the sign-in or the connection, with the reason in `error`. They passed `callbackURL` only, so a refusal such as `PROVIDER_NOT_LINKED` or `email_does_not_match` landed on the server's own English error page.
- 917e0a7: The sign-in handlers offer the second step for every way in. `onSecondFactor` and `onSendSecondFactor` came only with the `password` method, so a sign in by emailed code to an account with two-factor on was answered with a second step the block had no handler for. `secondFactorFromRedirect(address)` reads the mark a provider or sign-in link returns with when the account owes a second step, and answers what a handler would have.
- 4516470: The account security block keeps working after the session is a day old. Its `sessions` section read `/list-sessions`, which needs a fresh session, so `loadAccountSecurity` failed for a session past `session.freshAge`, and it put every session's token on the page. It now reads `/list-devices` and revokes by id: no token leaves the server, and a session of any age can load the page. The server needs this release of Entro Auth for those two endpoints.
  
  `accountSecurityHandlers` and `accountProfileHandlers` take `onSessionNotFresh`, called when the server refuses a change with `SESSION_NOT_FRESH` (connecting a provider, adding a passkey, changing the address), so the page can send the person to sign in again. The handler still throws the server's message for the block to show.
- 492dac5: Add `waitlistHandlers(client)`, the props that connect the Iris UI `Waitlist` block to the `waitlist` plugin, and `openInvitation(client, token)`, which opens an invitation on the page its link leads to and answers the invited address for `SignupForm`'s new `email` prop. The guide also shows passing what `secondFactorFromRedirect` answers to the `SignIn` block as `resume`, to finish a sign-in that came back held for the second step.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- b2bae89: `loadAccountSecurity` takes `formatDevice`, which names a session from its browser and system. A session was always named in English ("Chrome on macOS"), which a translated account page could not change.
- fcb5f28: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.

## 1.8.0-rc.14

No changes in this release.

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

## 1.8.0-rc.12

### Minor Changes

- e59eddc: `signUpHandlers` takes `credential: "passkey"`, for an account that has a passkey and no password. The form's details send a sign-in code, the code signs in, which creates the account, and the new `onCreatePasskey` adds a passkey from the last step of the Iris UI `SignupForm` block (its `credential="passkey"`). It needs `emailOTPClient` and `passkeyClient`. An address that already has an account is signed into it, and where that account has two-factor on, the code step says to sign in.

## 1.8.0-rc.11

No changes in this release.

## 1.8.0-rc.10

### Patch Changes

- fb871f6: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.

## 1.8.0-rc.9

### Minor Changes

- ba6b3bc: `accountSecurityHandlers` can delete the account. Name the `delete-account` section and the handlers gain `onDeleteAccount`, for the new delete section of the Iris UI `AccountSecurity` block. Where the server holds the deletion of an organization's only owner, the first call answers the organizations; the block asks, and the second call records the acknowledgement and deletes. `onAccountDeleted` is called once the account is gone, and `deletedCallbackURL` is where an emailed confirmation link lands. The contract gains `DeleteAccountResult` and `OwnedOrganization`.

## 1.8.0-rc.8

No changes in this release.

## 1.8.0-rc.7

No changes in this release.

## 1.8.0-rc.6

No changes in this release.

## 1.8.0-rc.5

No changes in this release.

## 1.8.0-rc.4

### Minor Changes

- 3dad4b2: The Iris `AccountSecurity` handlers can ask "is it you?" with a code sent to the account's own address. Set `emailCode` in the options (the server needs the `emailOTP` plugin, the client `emailOTPClient`): `loadAccountSecurity` then lists `"email-code"` among `identityWays`, and `accountSecurityHandlers` adds `onSendIdentityCode`. It is the way an account without a password has, one made through a provider or with a passkey; such an account could only be shown the refusal before. Refresh your copy of the `AccountSecurity` block and of `lib/auth-flow` from Iris UI when you take this release, also if you do not set `emailCode`: `IdentityWay` has a member an older copy does not know, so the data of `loadAccountSecurity` no longer typechecks against it.

## 1.8.0-rc.3

### Minor Changes

- dc83542: The Iris UI `AccountSecurity` block can answer `SESSION_NOT_FRESH` in place. A change the server refuses because the session signed in too long ago (connecting a provider, adding a passkey) now throws an `Error` named `IdentityRequired`; `loadAccountSecurity` answers `identityWays` (the password, or with two-factor on a passkey, the authenticator's code and a backup code) and `accountSecurityHandlers` answers `onConfirmIdentity`, which renews the session. With a copy of the block that has the two props, it asks "is it you?" in a dialog and makes the change again.
  
  Passing `onSessionNotFresh` keeps what happened before: it is called, the error keeps its plain name and the block does not ask. `loadAccountSecurity` now always answers `identityWays`, and reads the account's linked accounts for it when two-factor is off. The client needs `renewSession`, which every Entro Auth client has.
- dc83542: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`: where the browser lands when a provider refuses the sign-in or the connection, with the reason in `error`. They passed `callbackURL` only, so a refusal such as `PROVIDER_NOT_LINKED` or `email_does_not_match` landed on the server's own English error page.

## 1.8.0-rc.2

No changes in this release.

## 1.8.0-rc.1

No changes in this release.

## 1.8.0-beta.15

### Minor Changes

- 7ef038f: Add `waitlistHandlers(client)`, the props that connect the Iris UI `Waitlist` block to the `waitlist` plugin, and `openInvitation(client, token)`, which opens an invitation on the page its link leads to and answers the invited address for `SignupForm`'s new `email` prop. The guide also shows passing what `secondFactorFromRedirect` answers to the `SignIn` block as `resume`, to finish a sign-in that came back held for the second step.

## 1.8.0-beta.14

### Minor Changes

- 19182e6: The sign-in handlers offer the second step for every way in. `onSecondFactor` and `onSendSecondFactor` came only with the `password` method, so a sign in by emailed code to an account with two-factor on was answered with a second step the block had no handler for. `secondFactorFromRedirect(address)` reads the mark a provider or sign-in link returns with when the account owes a second step, and answers what a handler would have.
- 33d56e6: The account security block keeps working after the session is a day old. Its `sessions` section read `/list-sessions`, which needs a fresh session, so `loadAccountSecurity` failed for a session past `session.freshAge`, and it put every session's token on the page. It now reads `/list-devices` and revokes by id: no token leaves the server, and a session of any age can load the page. The server needs this release of Entro Auth for those two endpoints.
  
  `accountSecurityHandlers` and `accountProfileHandlers` take `onSessionNotFresh`, called when the server refuses a change with `SESSION_NOT_FRESH` (connecting a provider, adding a passkey, changing the address), so the page can send the person to sign in again. The handler still throws the server's message for the block to show.

## 1.8.0-beta.13

No changes in this release.

## 1.8.0-beta.12

### Minor Changes

- bc97f21: Add `@entro314labs/entro-auth-iris`, the handlers that run the Iris UI auth blocks on an Entro Auth client. `signInHandlers(client, { methods })` returns the props of the `SignIn` block, and of the full-page `LoginCentered`, for the methods you name: emailed code, password (by email or username, with the reset email and the two-factor step), sign-in link, passkey and single sign-on. `signUpHandlers(client, options)` returns the props of the `SignupForm` block: create the account, confirm its address by link or by code, and single sign-on. `resetPasswordHandlers(client, token)` returns the props of the `ResetPassword` block, the page the reset email opens. `loadAccountProfile` and `accountProfileHandlers` back the `AccountProfile` block (name, address). `loadAccountSecurity` and `accountSecurityHandlers` load and change what the `AccountSecurity` block shows: password, two-factor (by authenticator app, or by passkey with `twoFactorMethods`), passkeys, sessions and connected accounts. `loadOrganizationMembers` and `organizationMembersHandlers` do the same for the `OrganizationMembers` block: members, roles and invitations. `loadOrganizations` and `organizationSwitcherHandlers` back the `OrganizationSwitcher`, and `accountProfileHandlers` takes `uploadPhoto` to change and remove the photo.

### Patch Changes

- 69d2c41: `loadAccountSecurity` takes `formatDevice`, which names a session from its browser and system. A session was always named in English ("Chrome on macOS"), which a translated account page could not change.
