# @entro314labs/entro-auth-dbsc

## 2.5.0

### Breaking Changes

- 895f126: Reading a session with `disableRefresh: true` never sets a cookie. Without a database and with `session.cookieCache.refreshCache` on, which is the default there, such a read still refreshed the cookies when they were due, and any read could clear cookies that were no longer valid, as the device-bound sessions plugin did with a cached copy from before the session was bound, and with the cookie of an offer to bind one.
  
  **What to do:** nothing, unless a client passes `disableRefresh` on every read of a session that is kept in cookies only. Its cookies are then never renewed, and the person is signed out when they expire. Read the session without the flag somewhere that can set cookies, such as a route handler or the auth client in the browser.

### Patch Changes

- a926acb: A session used through a bearer token is no longer offered to the browser for binding when the request that carried the token renews it, such as a password change that revokes the other sessions. The browser could bind it, after which the client that held the token was refused, and a browser signed in as somebody else was given its cached session.

- a74d00d: What these plugins signed before a new secret was added to `secrets` keeps working while the earlier secret stays configured: device-bound sessions, which were signed out, passkey challenges, authorization requests waiting at the login or consent page of the OAuth provider and its logout confirmation, and SAML sign-ins waiting for their user. `dash()` still names the person in the sign-out event of such a session.

## 2.4.0

No changes in this release.

## 2.3.0

No changes in this release.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

### Minor Changes

- 4cde690: A session that is not device-bound yet is offered registration again when it is renewed: turning two-factor on or off, `/renew-session`, `/email-otp/renew-session`, or a two-factor code check for a signed-in session. Before, a session renewed before its browser registered stayed unbound until it ended. This also binds sessions created before the plugin was added, the next time their user steps up. An offer made before the renewal still stops working, so a copy of it cannot bind the renewed session.

## 2.0.0

### Patch Changes

- Updated dependencies [bdeaed4]
- Updated dependencies [1e17dce]
- Updated dependencies [7fa80a2]
- Updated dependencies [1255749]
- Updated dependencies [ef59598]
- Updated dependencies [4cbb4f9]
- Updated dependencies [582ed60]
- Updated dependencies [b758948]
- Updated dependencies [453495d]
- Updated dependencies [2ebbd8c]
- Updated dependencies [4eff481]
- Updated dependencies [060ad56]
- Updated dependencies [fdc7a80]
- Updated dependencies [229b868]
- Updated dependencies [e24c357]
- Updated dependencies [d7b0a34]
- Updated dependencies [3ae34a2]
- Updated dependencies [a45b968]
- Updated dependencies [2d6fa00]
- Updated dependencies [71576d0]
- Updated dependencies [9ab5fe6]
- Updated dependencies [45758f2]
- Updated dependencies [e97398a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [a118d10]
- Updated dependencies [e831c36]
- Updated dependencies [ce78fc7]
- Updated dependencies [59445af]
- Updated dependencies [2086ab7]
- Updated dependencies [2d95d50]
- Updated dependencies [a7cf91d]
- Updated dependencies [026934a]
- Updated dependencies [1121070]
- Updated dependencies [b4b6b8c]
- Updated dependencies [1b45c56]
- Updated dependencies [806354c]
- Updated dependencies [cf67965]
- Updated dependencies [dd576a9]
- Updated dependencies [b758948]
- Updated dependencies [6653cc7]
- Updated dependencies [6653cc7]
- Updated dependencies [f1dc9c2]
- Updated dependencies [5259950]
- Updated dependencies [2ebbd8c]
- Updated dependencies [a7b78a1]
- Updated dependencies [8f9f705]
- Updated dependencies [ac4ba35]
- Updated dependencies [45b49f8]
- Updated dependencies [9cb20c1]
- Updated dependencies [040f00a]
- Updated dependencies [2f6503b]
- Updated dependencies [ef255c6]
- Updated dependencies [3a38c32]
- Updated dependencies [ceae3de]
  - entro-auth@2.0.0
  - @entro-auth/call@2.0.0
  - @entro-auth/core@2.0.0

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

- b41b7d9: New `@entro314labs/entro-auth-dbsc` plugin binds sessions to the device that signed in, using Device Bound Session Credentials, so a session cookie copied to another machine, for example by cookie-stealing malware, no longer authenticates there or signs the user out.
  
  In a browser that implements the protocol, as of December 2026 Chrome on Windows (Chrome 145 and later) and macOS (Chrome 147 and later, turned on gradually by Google), the browser keeps a private key in the device's secure hardware, and Entro Auth then accepts the session only with a short-lived cookie that the browser renews by signing with that key. Browsers that do not implement it keep ordinary sessions. A copied bound cookie still works until it expires, within 10 minutes by default. A session renewed in place, such as when two-factor is turned on or by `/renew-session`, keeps its binding.
  
  Adding the plugin requires a migration for the new `session.dbscPublicKey` field.

### Patch Changes

- 2408404: Every plugin now exports its error codes as `<PLUGIN>_ERROR_CODES` from both its server and its client entry point (CIBA, which has no client entry point, from its server entry), and every client plugin that has codes carries them as `$ERROR_CODES`, so an application or the i18n plugin can import any plugin's codes the same way.
  
  - Newly exported from the server entry: `ADMIN_ERROR_CODES`, `ANONYMOUS_ERROR_CODES`, `CAPTCHA_ERROR_CODES`, `DEVICE_AUTHORIZATION_ERROR_CODES`, `EMAIL_OTP_ERROR_CODES`, `GENERIC_OAUTH_ERROR_CODES`, `HAVE_I_BEEN_PWNED_ERROR_CODES`, `MULTI_SESSION_ERROR_CODES`, `ORGANIZATION_ERROR_CODES` and `PHONE_NUMBER_ERROR_CODES`. `GENERIC_OAUTH_ERROR_CODES` and `HAVE_I_BEEN_PWNED_ERROR_CODES` are also exported from `@entro314labs/entro-auth/client/plugins`, since those plugins have no client plugin.
  - The device authorization, DBSC and SSO client plugins carry `$ERROR_CODES` and export their codes (`SSO_ERROR_CODES` and `SAML_ERROR_CODES` from `@entro314labs/entro-auth-sso/client`). The SSO server plugin carries `$ERROR_CODES` too.
  - The Sign-In With Ethereum plugin declares the codes it already answered with as `SIWE_ERROR_CODES`, from `plugins/siwe` and the client entry, and `siweClient()` carries them.
  - Codes that were answered but not declared are declared with the same message and status: `ORGANIZATION_DELETION_DISABLED` (organization), `FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE` (two-factor) and `RATE_LIMITED` (API key).
  - The multi-session plugin's `ERROR_CODES` export still works and is deprecated: import `MULTI_SESSION_ERROR_CODES`.
  - The i18n packs translate the SIWE, DBSC and OpsisID codes and the three newly declared ones in all 23 languages, 334 messages a language, which covers every exported code except the agent auth plugin's (its errors carry no `code`). The new translations were machine-translated and not reviewed by native speakers.
