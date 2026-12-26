# @better-auth/i18n

## 2.5.0

### Breaking Changes

- 4f5b148: The SSO plugin no longer calls an identity provider on a private network unless you allow it with the new `allowedPrivateOrigins` option. Listing the provider's origin in `trustedOrigins` used to be enough. The discovery, token, UserInfo, and JWKS endpoints of an OIDC provider are now refused when they are, or resolve to, a loopback, private, link-local, or otherwise non-public address. This is checked when a provider is registered or updated, which answers `discovery_private_host`, and again before each request at sign-in, which answers the new code `SSO_PROVIDER_PRIVATE_ADDRESS` in place of `discovery_private_host`. The callback redirects with the same code. Providers you already store, and those in `defaultSSO`, are checked too. The language packs translate the new code.
  
  **What to do:** if an identity provider really is on your private network, pass its origin: `sso({ allowedPrivateOrigins: ["https://idp.internal.example.com"] })`. A provider that uses discovery must stay in `trustedOrigins` as well. After upgrading, look in the server log for a warning that a provider was refused: it names the provider and the origin to add. An entry applies to every provider, so in a service where customers register their own, list only what any of them may make your server call. In development a loopback origin in `trustedOrigins`, such as `http://localhost:8080`, keeps working. Tests that run with `NODE_ENV=test` against a local identity provider need the option.

- 6ead3b0: Generic OAuth refuses a sign-in when the provider's ID token and its UserInfo response name different subjects (`sub`). This was checked only for a provider whose discovery document has a `jwks_uri`. It now also covers a provider with `authorizationUrl`, `tokenUrl` and `userInfoUrl` set by hand, and a profile with a `sub` returned by your own `getUserInfo`. The person is sent back with `error=unable_to_get_user_info`, and the server log names the provider with the new code `USER_INFO_SUBJECT_MISMATCH`. The language packs translate the new code.
  
  **What to do:** nothing if the two values are the same, as OpenID Connect requires. If a sign-in is now refused, check that `userInfoUrl` belongs to the same provider and application as `tokenUrl`. If your `getUserInfo` puts another identifier in `sub`, return it under another name, such as `account_id`, and read it in `accountSubject`.

## 2.4.0

### Breaking Changes

- d59089c: An organization permission check now has limits, and refuses a request over them before it reads the organization's dynamic roles: 64 distinct roles for a member, 64 resources and 256 distinct actions in one check. A check over a limit answers `400` with `TOO_MANY_MEMBER_ROLES` or `PERMISSION_CHECK_LIMIT_EXCEEDED`, and `checkRolePermission` returns `false`. A signed-in member could send a check with a list of any length, which the server walked for every role.
  
  A resource or role named like a property of `Object.prototype`, such as `constructor`, is an unknown resource and no longer an error, and `/organization/has-permission` accepts the older `permission` key beside `permissions`. The three new codes are in every language pack.

### Patch Changes

- 4762068: The 23 language packs now carry the SAML identity provider's errors: 32 messages, from "Unknown SAML service provider" to the signing-key rotation refusals. A person stopped on the way into an application was shown them in English whatever language the rest of the page was in. Three of its codes (`ACCESS_DENIED`, `EMAIL_NOT_VERIFIED`, `INTERNAL_ERROR`) are shared with other parts of the library and keep the packs' existing wording.

## 2.3.0

### Minor Changes

- c3d115e: The i18n plugin now translates the agent auth plugin's errors, in all 23 languages. An agent auth error body keeps the protocol's `error` and `message` and gains `code`, its key in `AGENT_AUTH_ERROR_CODES`, which the translations are looked up by. An error with a message more specific than the declared one has no `code` and stays in English. The packs also gain `UNAUTHORIZED`, which the core answers some requests with.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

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

### Patch Changes

- 643b95c: The plugins' types are back again: 1.10.3 was built by the publish workflow, whose build had the same problem as 1.10.1, and typed the plugins as the bare `EntroAuthPlugin`. Every build now produces the full types. Upgrade from 1.10.3 to 1.10.4.

## 1.10.3

No changes in this release.

## 1.10.2

### Patch Changes

- 8e99a52: The plugins' types are back: in 1.10.1 the published declarations typed `bearer`, `jwt`, `emailOTP`, `twoFactor`, `admin` and the other plugins as the bare `EntroAuthPlugin`, so `auth.api` lost their endpoints and applications failed to type-check. The code is unchanged; upgrade from 1.10.1 to 1.10.2.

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

- 810dca5: The 23 locale packs translate every code the core and its plugins declare: the plugins in the main package, and passkey, API key and CIBA. That is 294 messages a language. They held the core's first 36 codes and those of two-factor and email OTP, so an organization, admin, phone number, username, passkey or API key error was answered in English. The SSO plugin's seven single-logout codes are in, and `SAML_ERROR_CODES` is exported from that package; its other errors carry no declared code and stay in English. The translations were not reviewed by native speakers.
- ab19279: The page's language reaches the server and the mail with one setting. `i18nClient({ locale })` sends the language the page is in with every request as `Accept-Language`, so the default `"header"` strategy follows the page where it followed the browser. `currentLocale()` returns the locale the plugin resolved for the request being handled, for a mail callback to write in the same language without working it out again.
- 3f80727: The built-in locales translate the errors of the two-factor and email OTP plugins: a wrong or expired code, too many attempts, a locked account, and the two-factor setup refusals. They came back in English in all 23 languages, since the packs held core codes only.
- ae0964f: Locale detection matches a tag with a region the same way in every strategy: the dictionary for the exact tag when there is one (`pt-BR`), otherwise the one for its language (`fr-CA` or `fr_CA` uses `fr`). The cookie, session and callback strategies used to match only an exact key, so a cookie holding `el-GR` found nothing, and the header strategy could never reach a dictionary keyed by a full tag.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- 2408404: Every plugin now exports its error codes as `<PLUGIN>_ERROR_CODES` from both its server and its client entry point (CIBA, which has no client entry point, from its server entry), and every client plugin that has codes carries them as `$ERROR_CODES`, so an application or the i18n plugin can import any plugin's codes the same way.
  
  - Newly exported from the server entry: `ADMIN_ERROR_CODES`, `ANONYMOUS_ERROR_CODES`, `CAPTCHA_ERROR_CODES`, `DEVICE_AUTHORIZATION_ERROR_CODES`, `EMAIL_OTP_ERROR_CODES`, `GENERIC_OAUTH_ERROR_CODES`, `HAVE_I_BEEN_PWNED_ERROR_CODES`, `MULTI_SESSION_ERROR_CODES`, `ORGANIZATION_ERROR_CODES` and `PHONE_NUMBER_ERROR_CODES`. `GENERIC_OAUTH_ERROR_CODES` and `HAVE_I_BEEN_PWNED_ERROR_CODES` are also exported from `@entro314labs/entro-auth/client/plugins`, since those plugins have no client plugin.
  - The device authorization, DBSC and SSO client plugins carry `$ERROR_CODES` and export their codes (`SSO_ERROR_CODES` and `SAML_ERROR_CODES` from `@entro314labs/entro-auth-sso/client`). The SSO server plugin carries `$ERROR_CODES` too.
  - The Sign-In With Ethereum plugin declares the codes it already answered with as `SIWE_ERROR_CODES`, from `plugins/siwe` and the client entry, and `siweClient()` carries them.
  - Codes that were answered but not declared are declared with the same message and status: `ORGANIZATION_DELETION_DISABLED` (organization), `FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE` (two-factor) and `RATE_LIMITED` (API key).
  - The multi-session plugin's `ERROR_CODES` export still works and is deprecated: import `MULTI_SESSION_ERROR_CODES`.
  - The i18n packs translate the SIWE, DBSC and OpsisID codes and the three newly declared ones in all 23 languages, 334 messages a language, which covers every exported code except the agent auth plugin's (its errors carry no `code`). The new translations were machine-translated and not reviewed by native speakers.
- c6c2131: The i18n plugin lists `better-call` as a peer dependency, and the OAuth provider lists `@standard-schema/spec` as a dependency. Their type declarations name types from those packages, so without the entry a strict install could not resolve them and the affected types (the plugin's hook handler, the issues passed to `onRequestValidationError`) fell back to `any`.
- 42c936c: Deleting a user no longer reports success when a database read fails, a `user.delete.before` hook vetoes the delete, or the database skips it without an error. A failed read now surfaces as an error. A veto or a skipped delete answers `FAILED_TO_DELETE_USER` and keeps the user's sessions and accounts, on databases with transactions for a skipped delete. `user.delete.before` now runs before the session and account deletes.
- e28e5b3: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.
- d083bf2: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.
- 21caea7: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.
- b2bae89: Add a Greek locale (`el`) to the built-in translations.
- c37eea6: The locale packs translate the organization plugin's new `INVALID_ROLE_NAME` code, which makes 295 messages a language.
- 4904de5: A translated error keeps the rest of its body. The plugin rebuilt an endpoint's refusal from its code and message alone, so anything else it carried was lost in translation. All 23 locales have the new organization refusal.
- 116b55a: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.
- 0693289: The Japanese, Korean and Thai wording of the "only owner of an organization" refusal reads more naturally. The three messages added in 1.8.0-rc.8 are translated in all 23 locales; none has been reviewed by a native speaker.
- d16b5ff: A passkey the database refuses to delete is no longer left marked where the adapter runs transactions. The removal is announced before the delete so that a late delete cannot be missed, and an error could not tell a refused delete from one still on its way, so the passkey stayed marked and no other passkey of the account could be removed. The delete now runs in a transaction of its own: a statement refused inside it is rolled back, the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. Without transactions, and when the commit itself fails, the answer is `PASSKEY_REMOVAL_PENDING` as before.
- c98032f: Every error the SSO plugin answers to an application's own client carries a code. 37 places gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in), so an application could tell one refusal from another only by its English wording. Each now has a `code` beside the same message and status: `SSO_PROVIDER_NOT_FOUND`, `SSO_PROVIDER_ACCESS_DENIED`, `SSO_PROVIDER_ALREADY_EXISTS`, `OIDC_CLIENT_SECRET_REQUIRED` and 26 more. The eleven a person using the application reads are declared in `SSO_ERROR_CODES` and translated in all 23 languages, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which a page looks up in the packs itself. The codes that name an option or a request field stay in English. A response body that was `{ message }` is now `{ code, message }`, and with the i18n plugin on the message of a declared code is the general one for that code.
- 921337e: The SSO plugin's errors on registering a provider and verifying a domain are translated. The nine codes it answers with as JSON there (`DOMAIN_VERIFIED`, `IDENTIFIER_TOO_LONG`, `NO_PENDING_VERIFICATION`, `DOMAIN_VERIFICATION_FAILED`, `INVALID_DOMAIN`, `SSO_PROVIDER_CHANGED`, `SSO_PROVIDER_MUTATION_REJECTED`, `SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH`, `SAML_INVALID_SP_METADATA`) are declared as `SSO_ERROR_CODES`, exported from `@entro314labs/entro-auth-sso`, and the i18n packs hold them in all 23 languages. No code or status changed. With the i18n plugin on, the message of these codes is the general one for the code, in English too, where a few said more (the domain that could not be verified). The codes of a rejected SAML response and of a failed user resolution stay as they were: they reach the browser as a redirect, where the application words the message.
- 676fadf: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.
- d866bdd: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

## 1.8.0-rc.14

No changes in this release.

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

## 1.8.0-rc.12

No changes in this release.

## 1.8.0-rc.11

### Patch Changes

- bb7fdf6: Every error the SSO plugin answers to an application's own client carries a code. 37 places gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in), so an application could tell one refusal from another only by its English wording. Each now has a `code` beside the same message and status: `SSO_PROVIDER_NOT_FOUND`, `SSO_PROVIDER_ACCESS_DENIED`, `SSO_PROVIDER_ALREADY_EXISTS`, `OIDC_CLIENT_SECRET_REQUIRED` and 26 more. The eleven a person using the application reads are declared in `SSO_ERROR_CODES` and translated in all 23 languages, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which a page looks up in the packs itself. The codes that name an option or a request field stay in English. A response body that was `{ message }` is now `{ code, message }`, and with the i18n plugin on the message of a declared code is the general one for that code.

## 1.8.0-rc.10

### Patch Changes

- c4996df: The SSO plugin's errors on registering a provider and verifying a domain are translated. The nine codes it answers with as JSON there (`DOMAIN_VERIFIED`, `IDENTIFIER_TOO_LONG`, `NO_PENDING_VERIFICATION`, `DOMAIN_VERIFICATION_FAILED`, `INVALID_DOMAIN`, `SSO_PROVIDER_CHANGED`, `SSO_PROVIDER_MUTATION_REJECTED`, `SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH`, `SAML_INVALID_SP_METADATA`) are declared as `SSO_ERROR_CODES`, exported from `@entro314labs/entro-auth-sso`, and the i18n packs hold them in all 23 languages. No code or status changed. With the i18n plugin on, the message of these codes is the general one for the code, in English too, where a few said more (the domain that could not be verified). The codes of a rejected SAML response and of a failed user resolution stay as they were: they reach the browser as a redirect, where the application words the message.

## 1.8.0-rc.9

### Patch Changes

- 21c2685: The Japanese, Korean and Thai wording of the "only owner of an organization" refusal reads more naturally. The three messages added in 1.8.0-rc.8 are translated in all 23 locales; none has been reviewed by a native speaker.

## 1.8.0-rc.8

### Minor Changes

- 94e1f84: The page's language reaches the server and the mail with one setting. `i18nClient({ locale })` sends the language the page is in with every request as `Accept-Language`, so the default `"header"` strategy follows the page where it followed the browser. `currentLocale()` returns the locale the plugin resolved for the request being handled, for a mail callback to write in the same language without working it out again.

### Patch Changes

- 9d234f5: A translated error keeps the rest of its body. The plugin rebuilt an endpoint's refusal from its code and message alone, so anything else it carried was lost in translation. All 23 locales have the new organization refusal.
- f61fac7: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.
- 769836e: A passkey the database refuses to delete is no longer left marked where the adapter runs transactions. The removal is announced before the delete so that a late delete cannot be missed, and an error could not tell a refused delete from one still on its way, so the passkey stayed marked and no other passkey of the account could be removed. The delete now runs in a transaction of its own: a statement refused inside it is rolled back, the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. Without transactions, and when the commit itself fails, the answer is `PASSKEY_REMOVAL_PENDING` as before.

## 1.8.0-rc.7

No changes in this release.

## 1.8.0-rc.6

No changes in this release.

## 1.8.0-rc.5

No changes in this release.

## 1.8.0-rc.4

No changes in this release.

## 1.8.0-rc.3

No changes in this release.

## 1.8.0-rc.2

No changes in this release.

## 1.8.0-rc.1

### Patch Changes

- 62ef843: The locale packs translate the organization plugin's new `INVALID_ROLE_NAME` code, which makes 295 messages a language.

## 1.8.0-beta.15

### Minor Changes

- 1f9468d: The 23 locale packs translate every code the core and its plugins declare: the plugins in the main package, and passkey, API key and CIBA. That is 294 messages a language. They held the core's first 36 codes and those of two-factor and email OTP, so an organization, admin, phone number, username, passkey or API key error was answered in English. The SSO plugin's seven single-logout codes are in, and `SAML_ERROR_CODES` is exported from that package; its other errors carry no declared code and stay in English. The translations were not reviewed by native speakers.

### Patch Changes

- f30ca4e: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.
- 829cecc: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.
- 4cf4177: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.
- 318e8de: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.

## 1.8.0-beta.14

### Minor Changes

- 67f6d74: The built-in locales translate the errors of the two-factor and email OTP plugins: a wrong or expired code, too many attempts, a locked account, and the two-factor setup refusals. They came back in English in all 23 languages, since the packs held core codes only.
- eafe7fe: Locale detection matches a tag with a region the same way in every strategy: the dictionary for the exact tag when there is one (`pt-BR`), otherwise the one for its language (`fr-CA` or `fr_CA` uses `fr`). The cookie, session and callback strategies used to match only an exact key, so a cookie holding `el-GR` found nothing, and the header strategy could never reach a dictionary keyed by a full tag.

### Patch Changes

- b3aabf7: The i18n plugin lists `better-call` as a peer dependency, and the OAuth provider lists `@standard-schema/spec` as a dependency. Their type declarations name types from those packages, so without the entry a strict install could not resolve them and the affected types (the plugin's hook handler, the issues passed to `onRequestValidationError`) fell back to `any`.
- f565f80: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

## 1.8.0-beta.13

No changes in this release.

## 1.8.0-beta.12

### Patch Changes

- 42c936c: Deleting a user no longer reports success when a database read fails, a `user.delete.before` hook vetoes the delete, or the database skips it without an error. A failed read now surfaces as an error. A veto or a skipped delete answers `FAILED_TO_DELETE_USER` and keeps the user's sessions and accounts, on databases with transactions for a skipped delete. `user.delete.before` now runs before the session and account deletes.
- 69d2c41: Add a Greek locale (`el`) to the built-in translations.

## 1.8.0-beta.11

## 1.8.0-beta.10

## 1.8.0-beta.9

## 1.8.0-beta.8

## 1.8.0-beta.7

## 1.8.0-beta.6

## 1.8.0-beta.5

## 1.8.0-beta.4

## 1.8.0-beta.3

## 1.8.0-beta.2

## 1.8.0-beta.1

## 1.8.0-beta.0

### Patch Changes

- Updated dependencies [[`5fd850f`](https://github.com/better-auth/better-auth/commit/5fd850f926a9500219d14d13adc5cbd2436d105e), [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf), [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf), [`034da07`](https://github.com/better-auth/better-auth/commit/034da07dbe92a0ce0ef735f2f31baff756cc25d1)]:
  - better-auth@1.8.0-beta.0
  - @better-auth/core@1.8.0-beta.0

## 1.7.27

## 1.7.26

## 1.7.25

## 1.7.24

## 1.7.23

## 1.7.22

## 1.7.21

## 1.7.20

## 1.7.19

## 1.7.18

## 1.7.17

## 1.7.16

## 1.7.15

## 1.7.14

## 1.7.13

## 1.7.12

## 1.7.11

## 1.7.10

## 1.7.9

## 1.7.8

## 1.7.7

## 1.7.6

## 1.7.5

## 1.7.4

## 1.7.3

## 1.7.2

## 1.7.1

## 1.7.0

### Minor Changes

- [#9157](https://github.com/better-auth/better-auth/pull/9157) [`30a1fb9`](https://github.com/better-auth/better-auth/commit/30a1fb9c05f26abec19ab73bf9dd63d8ca707593) Thanks [@sovetski](https://github.com/sovetski)! - feat(i18n): add built-in translations for 22 languages

## 1.7.0-rc.6

## 1.7.0-rc.5

## 1.7.0-rc.4

## 1.7.0-rc.3

## 1.7.0-rc.2

## 1.7.0-rc.1

## 1.7.0-rc.0

## 1.7.0-beta.10

## 1.7.0-beta.9

### Patch Changes

- Updated dependencies []:
  - better-auth@1.7.0-beta.9
  - @better-auth/core@1.7.0-beta.9

## 1.7.0-beta.8

### Patch Changes

- Updated dependencies [[`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`06daf70`](https://github.com/better-auth/better-auth/commit/06daf7011e548ef5a7d513c96e3a440331977a7d), [`a83152e`](https://github.com/better-auth/better-auth/commit/a83152e2e884b1ac1724f95cea2056795d60e5cc), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c)]:
  - better-auth@1.7.0-beta.8
  - @better-auth/core@1.7.0-beta.8

## 1.7.0-beta.7

### Patch Changes

- Updated dependencies [[`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0)]:
  - better-auth@1.7.0-beta.7
  - @better-auth/core@1.7.0-beta.7

## 1.7.0-beta.6

### Patch Changes

- Updated dependencies [[`b36c38f`](https://github.com/better-auth/better-auth/commit/b36c38f9842d3416689340552989449a32007819), [`73541c1`](https://github.com/better-auth/better-auth/commit/73541c119041113b1909fe244ff4b8210618b5b5), [`bf39cbf`](https://github.com/better-auth/better-auth/commit/bf39cbf13f3b934f728cde72b1e7ebdc4c85f641), [`e53582c`](https://github.com/better-auth/better-auth/commit/e53582ce55a0ddbca62f52efeb3459523816f222), [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9), [`d2a79ba`](https://github.com/better-auth/better-auth/commit/d2a79bae79b88e2b28cb678f5eefd9759239b627), [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734), [`652fa53`](https://github.com/better-auth/better-auth/commit/652fa53e4912837fe234651e7c7705fb35abe188), [`6fe9faa`](https://github.com/better-auth/better-auth/commit/6fe9faab65eb640dbe9bb762954a068586e8661c), [`ad35ead`](https://github.com/better-auth/better-auth/commit/ad35eadd130162565a1b93c27f3a66910dca0b0e)]:
  - better-auth@1.7.0-beta.6
  - @better-auth/core@1.7.0-beta.6

## 1.7.0-beta.5

### Patch Changes

- Updated dependencies [[`0cbaf81`](https://github.com/better-auth/better-auth/commit/0cbaf81bed9dec4c56880ee78a532262386e1ec5), [`e014029`](https://github.com/better-auth/better-auth/commit/e0140297a59ddb59cccbcb4ba46c513de8cb86a7), [`ec8a38c`](https://github.com/better-auth/better-auth/commit/ec8a38c08f5cfe2d922be0f8a49f2d0fa84de799), [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`e0d2b9e`](https://github.com/better-auth/better-auth/commit/e0d2b9eb9b4a515e1b73be71e1e3681faaa9b55f), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`76a3342`](https://github.com/better-auth/better-auth/commit/76a33429fc2a3edcc85307bf81b9d92a95f9de6c), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f)]:
  - better-auth@1.7.0-beta.5
  - @better-auth/core@1.7.0-beta.5

## 1.7.0-beta.4

## 1.6.30

### Patch Changes

- Updated dependencies [[`07c1718`](https://github.com/better-auth/better-auth/commit/07c17189f58502bf038e5f22766f8a99df60ac99)]:
  - @better-auth/core@1.6.30
  - better-auth@1.6.30

## 1.6.29

### Patch Changes

- Updated dependencies [[`e6e1b4e`](https://github.com/better-auth/better-auth/commit/e6e1b4e8146a84d2a2c5fe2c497c81d03dfc2ad3)]:
  - better-auth@1.6.29
  - @better-auth/core@1.6.29

## 1.6.28

### Patch Changes

- Updated dependencies [[`773de54`](https://github.com/better-auth/better-auth/commit/773de54b18c0e920a3542bdecaf8b42fffc0dc4b), [`2ad2928`](https://github.com/better-auth/better-auth/commit/2ad2928f967afa9f9858caecd01466ecb8686982)]:
  - better-auth@1.6.28
  - @better-auth/core@1.6.28

## 1.6.27

### Patch Changes

- Updated dependencies [[`2ae491e`](https://github.com/better-auth/better-auth/commit/2ae491eac3ece50839a0eb2d4f868c4deedac67b), [`90b5093`](https://github.com/better-auth/better-auth/commit/90b509344794b8064700371cbc04b985d0519839)]:
  - @better-auth/core@1.6.27
  - better-auth@1.6.27

## 1.6.26

### Patch Changes

- Updated dependencies [[`9ede805`](https://github.com/better-auth/better-auth/commit/9ede8059b56e1415c1e8cfdd93ff72691b848bbf), [`5a811f1`](https://github.com/better-auth/better-auth/commit/5a811f1b4314b8bcf6f21c0b72de5cb67d552d97), [`d8327f1`](https://github.com/better-auth/better-auth/commit/d8327f1fea92243b6fea1b0ab183e2a989792c0c), [`e2c73fb`](https://github.com/better-auth/better-auth/commit/e2c73fbec87f5e19f6a2b5ac371bc5bba9bd49ff), [`af50c45`](https://github.com/better-auth/better-auth/commit/af50c45553a62cfb6cdcdede86828731ca00c22c), [`701cd43`](https://github.com/better-auth/better-auth/commit/701cd43babac52784d855291a6adc0cf3fba7970), [`a30e274`](https://github.com/better-auth/better-auth/commit/a30e274b5daed6057086d76b91d17abfa02196d7), [`e7b0eba`](https://github.com/better-auth/better-auth/commit/e7b0eba327e050f50764802e21484c6cabb56600), [`2b4a14f`](https://github.com/better-auth/better-auth/commit/2b4a14f180ed2eeb9692d6933064b001f66ec52c), [`7552a3b`](https://github.com/better-auth/better-auth/commit/7552a3b563fe1ae922fb65db12d005c38a12614d), [`ea38fca`](https://github.com/better-auth/better-auth/commit/ea38fcac7435137604e9b3ba2fe149a1848d0eeb), [`a03e4c1`](https://github.com/better-auth/better-auth/commit/a03e4c18677e2dc01a9b47b2a8017b92dbf9ece7)]:
  - better-auth@1.6.26
  - @better-auth/core@1.6.26

## 1.6.25

### Patch Changes

- Updated dependencies [[`5124c34`](https://github.com/better-auth/better-auth/commit/5124c3487903e96223bb3f54347724bb0204bb95), [`0ffd1fb`](https://github.com/better-auth/better-auth/commit/0ffd1fb28d44a8266d62791cd4c97e263444d03b), [`7439359`](https://github.com/better-auth/better-auth/commit/743935991f9991e8243d6c3d14773b9cfca462e8)]:
  - better-auth@1.6.25
  - @better-auth/core@1.6.25

## 1.6.24

### Patch Changes

- Updated dependencies [[`03dc5a0`](https://github.com/better-auth/better-auth/commit/03dc5a046f536994950800ea557b8e2e2e0cdfdd), [`7508940`](https://github.com/better-auth/better-auth/commit/750894037639c4158472cc1d4994b0e07bf1f59a), [`bae7198`](https://github.com/better-auth/better-auth/commit/bae71988ab79aeb4f19f245ceabac9eca8706a50), [`ef4d273`](https://github.com/better-auth/better-auth/commit/ef4d27360cec8a0bc11a94e135ea4a3dd32b1969), [`6758231`](https://github.com/better-auth/better-auth/commit/6758231905d2e86a7b3f058dd05c17ba739aa80f), [`99dbdd7`](https://github.com/better-auth/better-auth/commit/99dbdd7ea98740d11689394220a718dfb9579276), [`086ca91`](https://github.com/better-auth/better-auth/commit/086ca91f51dd8158aff6cbf54c4f9c7ce220914d), [`8f2dedd`](https://github.com/better-auth/better-auth/commit/8f2dedd89301da9fb52c1a64df6a9683f9be55fd), [`4e685ee`](https://github.com/better-auth/better-auth/commit/4e685eef420b5576913b9803b58c7e7ee7342203), [`3bf0e49`](https://github.com/better-auth/better-auth/commit/3bf0e4981e025ba9af684013a27b0102a04f7c56), [`f59a0ee`](https://github.com/better-auth/better-auth/commit/f59a0ee7895a024ddd4c5c387344173888e17be4), [`54fab08`](https://github.com/better-auth/better-auth/commit/54fab084469a27257e66a0814523ebac7145ef5d), [`0f2cc1b`](https://github.com/better-auth/better-auth/commit/0f2cc1b33b77850948dac4d889e5f46bba41e8d5), [`ae78109`](https://github.com/better-auth/better-auth/commit/ae781091186f321b4e4ec9e84f64b6e4d5ea1043), [`46d2bf0`](https://github.com/better-auth/better-auth/commit/46d2bf02c98902da7b344753372d48cfe0e5ebb3), [`29a373e`](https://github.com/better-auth/better-auth/commit/29a373eaf1778820061a9380c29831c2de2ce704), [`f6d18fa`](https://github.com/better-auth/better-auth/commit/f6d18fa8f79b9323e10b50f72e2b1a088844e4bb), [`f23ce50`](https://github.com/better-auth/better-auth/commit/f23ce5012ea47fac1a69b1dad203dfdef3830fd0), [`c4d1dda`](https://github.com/better-auth/better-auth/commit/c4d1ddaa952eab7edfec942fab223f35798518ab)]:
  - better-auth@1.6.24
  - @better-auth/core@1.6.24

## 1.6.23

### Patch Changes

- Updated dependencies [[`8581f97`](https://github.com/better-auth/better-auth/commit/8581f97ea0000e03edd6aa7911efabf694a9ff95)]:
  - better-auth@1.6.23
  - @better-auth/core@1.6.23

## 1.6.22

### Patch Changes

- Updated dependencies [[`c06a56d`](https://github.com/better-auth/better-auth/commit/c06a56d83a40bbaeac12d3a8b8b67e59f92a9110), [`8bd43d9`](https://github.com/better-auth/better-auth/commit/8bd43d9d8312fd9ddbfb8fb5c827cf0a0e55132d), [`3a035e9`](https://github.com/better-auth/better-auth/commit/3a035e968e27bfdee1e53ad857e5569090d9f2d1)]:
  - better-auth@1.6.22
  - @better-auth/core@1.6.22

## 1.6.21

### Patch Changes

- Updated dependencies [[`e0762a1`](https://github.com/better-auth/better-auth/commit/e0762a127ce351a96614e60866b3455e6eddffa1), [`882cf9e`](https://github.com/better-auth/better-auth/commit/882cf9e592d1d305b5b78cadbb10aaeee7acd6dc), [`f52e1ab`](https://github.com/better-auth/better-auth/commit/f52e1ab50b60d289b64d6b06f1bff5a4358cdfd0), [`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a), [`b5bec19`](https://github.com/better-auth/better-auth/commit/b5bec193a56cec2f7b71c84d71dacb632f0b96a0), [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86), [`239bcc8`](https://github.com/better-auth/better-auth/commit/239bcc836cf39c4fb409a15333be45134f9e9e65), [`1bc370a`](https://github.com/better-auth/better-auth/commit/1bc370aef5c249e82127cb9d35972101087ecde6), [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de), [`461ca6f`](https://github.com/better-auth/better-auth/commit/461ca6fd2453a2e145fa18a1df543e435e884701), [`88409b0`](https://github.com/better-auth/better-auth/commit/88409b0078c2bfddcc6503031fff333bfa045cd2), [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055), [`b046f9e`](https://github.com/better-auth/better-auth/commit/b046f9ec112b2cf547efea8dc870a4895602c53b), [`ae647b4`](https://github.com/better-auth/better-auth/commit/ae647b4abe5a4d606c326f1ce0ffa2500b5424d1)]:
  - better-auth@1.6.21
  - @better-auth/core@1.6.21

## 1.6.20

### Patch Changes

- [#9872](https://github.com/better-auth/better-auth/pull/9872) [`3965752`](https://github.com/better-auth/better-auth/commit/3965752b5a2ab4507d071f9d18f88b47da9a3a6f) Thanks [@WilsonnnTan](https://github.com/WilsonnnTan)! - Improved i18n fallback behavior so error messages stay in the built-in English text when no default locale is configured and no English translations are provided, instead of unexpectedly using the first available translation.

- Updated dependencies [[`21448b1`](https://github.com/better-auth/better-auth/commit/21448b1b77681e71e80ae0728d8658c936c18eb8), [`8ecf238`](https://github.com/better-auth/better-auth/commit/8ecf23817f5e501bdd8ab63ad5fdf2554ff1dff5), [`930f534`](https://github.com/better-auth/better-auth/commit/930f5341d956bf3075f43758392a5c7f50947104)]:
  - better-auth@1.6.20
  - @better-auth/core@1.6.20

## 1.6.19

### Patch Changes

- Updated dependencies [[`de4aa52`](https://github.com/better-auth/better-auth/commit/de4aa52e991f0a56786300af3e0d9ac8331f1996), [`b4b0266`](https://github.com/better-auth/better-auth/commit/b4b02660c760fe4c8889d1311a3dbf3165f88d0b), [`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63), [`581f827`](https://github.com/better-auth/better-auth/commit/581f8271fb911cea2ce74810e086709909457cd3), [`8407885`](https://github.com/better-auth/better-auth/commit/840788502a13d6fa4aa4540b930ddb4a99dc1ed6), [`c1a8a64`](https://github.com/better-auth/better-auth/commit/c1a8a64c146fab20c7ad0076ffdf12eff9adc17a), [`635f190`](https://github.com/better-auth/better-auth/commit/635f1908702d0c63cf66b4e5f054e9d527a3c8f7), [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246), [`c2f718f`](https://github.com/better-auth/better-auth/commit/c2f718fcdeec0c1767bb8acd5fefdd3810863b0a), [`7d18175`](https://github.com/better-auth/better-auth/commit/7d18175637a0b95a501fde0cf3db080879367a9d)]:
  - better-auth@1.6.19
  - @better-auth/core@1.6.19

## 1.6.18

### Patch Changes

- Updated dependencies [[`9ef7240`](https://github.com/better-auth/better-auth/commit/9ef7240fec4a9d8469dd5ed24249949d3400e732), [`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c)]:
  - better-auth@1.6.18
  - @better-auth/core@1.6.18

## 1.6.17

### Patch Changes

- Updated dependencies [[`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`3e99e6c`](https://github.com/better-auth/better-auth/commit/3e99e6c77ef788377a3ddb7abe790c7dc3df1493), [`96c78c3`](https://github.com/better-auth/better-auth/commit/96c78c3e983ab3a2d914780fcc5d66d90537f9ac), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`ed7b6c9`](https://github.com/better-auth/better-auth/commit/ed7b6c9ac0fa2bb7f246f552b41046302ef8138c), [`e0a768c`](https://github.com/better-auth/better-auth/commit/e0a768c973f9d9ccd4aee959efcbe1fbcc2e608d), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`d9c526b`](https://github.com/better-auth/better-auth/commit/d9c526b2a57afe9e01ff25da400f1d634b4c1ac7), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`8960f5f`](https://github.com/better-auth/better-auth/commit/8960f5f3bd2f0dccbfb768d69737d8a24d793a9e), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`5c289b5`](https://github.com/better-auth/better-auth/commit/5c289b52bc166be3a36ec3c112b04195dc7621d8), [`1dbf5bb`](https://github.com/better-auth/better-auth/commit/1dbf5bb59de5d628f0d07d5e846eba8287b831d7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`59e0ccb`](https://github.com/better-auth/better-auth/commit/59e0ccbedc6c336b1e77f71c62484d654fd2fca3), [`b803c61`](https://github.com/better-auth/better-auth/commit/b803c61fdcfc64be4e26bf6fa10953621f0070cc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7)]:
  - better-auth@1.6.17
  - @better-auth/core@1.6.17

## 1.6.16

### Patch Changes

- Updated dependencies [[`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`87e7aa5`](https://github.com/better-auth/better-auth/commit/87e7aa5e0fd8f19b326beb5bec409a9ed1f245ca), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`893cf6c`](https://github.com/better-auth/better-auth/commit/893cf6cb3f1f2669b39f6ac8d3d49cf830e5732e), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`5e49c56`](https://github.com/better-auth/better-auth/commit/5e49c56a9e12a9b6b3fd1202bbc7a2fc97aeeafd), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15)]:
  - better-auth@1.6.16
  - @better-auth/core@1.6.16

## 1.6.15

### Patch Changes

- Updated dependencies [[`1012b69`](https://github.com/better-auth/better-auth/commit/1012b690466ccd7078441dbfb406eef166fca805), [`ad60333`](https://github.com/better-auth/better-auth/commit/ad60333d1517142d688c61b6ccee14b4c30864ae), [`0933c05`](https://github.com/better-auth/better-auth/commit/0933c050ff8735466a273347c9aab0fdd8cd38ff), [`b0ddfd3`](https://github.com/better-auth/better-auth/commit/b0ddfd3433cafac312ee99ec5fb7dbb9a240da35)]:
  - better-auth@1.6.15
  - @better-auth/core@1.6.15

## 1.6.14

### Patch Changes

- Updated dependencies [[`2d9781a`](https://github.com/better-auth/better-auth/commit/2d9781a83ddc7b51ecffbd7d24c28e4b917e2323), [`5a2d642`](https://github.com/better-auth/better-auth/commit/5a2d642bc7d940f4242df9b304818a8653ea2a10), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f), [`9d3450a`](https://github.com/better-auth/better-auth/commit/9d3450ae23e8387d24adfb7bb1cb24cc6965b6e3)]:
  - better-auth@1.6.14
  - @better-auth/core@1.6.14

## 1.6.13

### Patch Changes

- Updated dependencies [[`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - better-auth@1.7.0-beta.4
  - @better-auth/core@1.7.0-beta.4

## 1.7.0-beta.3

### Minor Changes

- [#9157](https://github.com/better-auth/better-auth/pull/9157) [`30a1fb9`](https://github.com/better-auth/better-auth/commit/30a1fb9c05f26abec19ab73bf9dd63d8ca707593) Thanks [@sovetski](https://github.com/sovetski)! - feat(i18n): add built-in translations for 22 languages

### Patch Changes

- Updated dependencies [[`4e8e4c7`](https://github.com/better-auth/better-auth/commit/4e8e4c7fc5fb2723144cbf41c4a1bfa28de8d671), [`523f95c`](https://github.com/better-auth/better-auth/commit/523f95c10db24b790bbd75fe85c86c34d3465267), [`729c00d`](https://github.com/better-auth/better-auth/commit/729c00d74c94f558893da1e3a9ee86451d1b23da)]:
  - better-auth@1.7.0-beta.3
  - @better-auth/core@1.7.0-beta.3

## 1.7.0-beta.2

### Patch Changes

- Updated dependencies [[`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4), [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09), [`954b664`](https://github.com/better-auth/better-auth/commit/954b664f4f251f8dd028451dab3ab43067dbf890), [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - better-auth@1.7.0-beta.2
  - @better-auth/core@1.7.0-beta.2

## 1.7.0-beta.1

### Patch Changes

- Updated dependencies [[`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45), [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f), [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f), [`c7d2253`](https://github.com/better-auth/better-auth/commit/c7d22539ec4f7322d9625ae2953d397c3863d097), [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7), [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af), [`6f2948e`](https://github.com/better-auth/better-auth/commit/6f2948e87bb5fa14bd2174a91f7143e1eced1b87)]:
  - better-auth@1.7.0-beta.1
  - @better-auth/core@1.7.0-beta.1

## 1.7.0-beta.0

### Patch Changes

- Updated dependencies [[`6ce30cf`](https://github.com/better-auth/better-auth/commit/6ce30cf13853619b9022e93bd6ecb956bc32482d), [`f6428d0`](https://github.com/better-auth/better-auth/commit/f6428d02fcabc2e628f39b0e402f1a6eb0602649), [`c5066fe`](https://github.com/better-auth/better-auth/commit/c5066fe5d68babf2376cfc63d813de5542eca463), [`5f84335`](https://github.com/better-auth/better-auth/commit/5f84335815d75410320bdfa665a6712d3416b04f), [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656), [`544f1c6`](https://github.com/better-auth/better-auth/commit/544f1c63c9826831d96a126fbe568d8a8a8fde68)]:
  - better-auth@1.7.0-beta.0
  - @better-auth/core@1.7.0-beta.0

## 1.6.10

### Patch Changes

- Updated dependencies [[`1e0f26d`](https://github.com/better-auth/better-auth/commit/1e0f26d4c83608d14a533f33458ade0f8504fd16), [`8c1e917`](https://github.com/better-auth/better-auth/commit/8c1e91757d91d103c332e90201c39ce5892c37e8), [`b2d655c`](https://github.com/better-auth/better-auth/commit/b2d655c77c7c627ada17456d1de106fdce6fa18e), [`09f1327`](https://github.com/better-auth/better-auth/commit/09f1327acb9c6bbfeb272dc62c7013172cf33153), [`906b7b3`](https://github.com/better-auth/better-auth/commit/906b7b34a710d49798e166395da2bcd2be13ef46), [`e9c978e`](https://github.com/better-auth/better-auth/commit/e9c978e2af9e61d35f50fd040305cbb8fdda32ba), [`e71aad3`](https://github.com/better-auth/better-auth/commit/e71aad3b6d67502cfb770fa8890f3ab58c537114), [`80a655d`](https://github.com/better-auth/better-auth/commit/80a655d271dcae5f785a70f13be60f80fb828cf1), [`15ff28a`](https://github.com/better-auth/better-auth/commit/15ff28a957a18df8ecd2aa08d66b94c91ae9a6a4), [`88a7c67`](https://github.com/better-auth/better-auth/commit/88a7c678f4db3f7da580d53071b2595b92354a45), [`9a7b51d`](https://github.com/better-auth/better-auth/commit/9a7b51d0d3dfbc6b2697fe5f9edd0bb480bdf89b), [`1b25902`](https://github.com/better-auth/better-auth/commit/1b259024dcd1bbbc08559ee057f22c01929a72a7), [`cf59136`](https://github.com/better-auth/better-auth/commit/cf591360e72a8d01741618cd61cdeea84cf8398a), [`a597ee0`](https://github.com/better-auth/better-auth/commit/a597ee01ed4e6d85aba5ee9f15100acc578390d9), [`fc02ced`](https://github.com/better-auth/better-auth/commit/fc02cedb708e2b5987a177539a903cc35155a426), [`9f1ef1f`](https://github.com/better-auth/better-auth/commit/9f1ef1f7e5500e0b3dbe2a18e25e3519847cd7a9), [`36ef808`](https://github.com/better-auth/better-auth/commit/36ef808c6cedec6eeb9a3a4e6790e0ab46d96ff3), [`c1336c5`](https://github.com/better-auth/better-auth/commit/c1336c563d45f93ca3fd4da4e6c767fc267d86d0), [`3a9a2c3`](https://github.com/better-auth/better-auth/commit/3a9a2c37eeab1d0c98845a47642d4dc27fe54ceb), [`fde0432`](https://github.com/better-auth/better-auth/commit/fde043207ef3d5a5e1f74aa5ddabf77d523d52d4), [`2220a6d`](https://github.com/better-auth/better-auth/commit/2220a6d6c25ebd24c8568131636389dc0c12f82b)]:
  - better-auth@1.6.10
  - @better-auth/core@1.6.10

## 1.6.9

### Patch Changes

- Updated dependencies [[`815ecf6`](https://github.com/better-auth/better-auth/commit/815ecf62b6f6c5bf656ab55da393ce63d7eed0a6)]:
  - @better-auth/core@1.6.9
  - better-auth@1.6.9

## 1.6.8

### Patch Changes

- Updated dependencies [[`856ab24`](https://github.com/better-auth/better-auth/commit/856ab2426c0dce7377ee1ca26dbb7d9e52fb6429), [`9aa8e63`](https://github.com/better-auth/better-auth/commit/9aa8e63de84549634216e13e407cf6d8aa61acc3)]:
  - better-auth@1.6.8
  - @better-auth/core@1.6.8

## 1.6.7

### Patch Changes

- Updated dependencies [[`307196a`](https://github.com/better-auth/better-auth/commit/307196a405e067f4a863de2ed68528e8d4bdc162), [`4a180f0`](https://github.com/better-auth/better-auth/commit/4a180f0b0c084c59e7b006058d3fdbd8542face5), [`4f373ee`](https://github.com/better-auth/better-auth/commit/4f373eed8a42e02460dbd2ee9973b9493cea04eb), [`e1b1cfc`](https://github.com/better-auth/better-auth/commit/e1b1cfc7a262c8bf0c383a7b2b1d140472d33e56), [`d053a45`](https://github.com/better-auth/better-auth/commit/d053a4583e0db9132e52a100ae33e13d040a6bae)]:
  - better-auth@1.6.7
  - @better-auth/core@1.6.7

## 1.6.6

### Patch Changes

- Updated dependencies [[`b5742f9`](https://github.com/better-auth/better-auth/commit/b5742f9d08d7c6ae0848279b79c8bcc0a09082d7), [`4debfb6`](https://github.com/better-auth/better-auth/commit/4debfb600ff448f3e63ed242a2fb5a2c41654be1), [`9ea7eb1`](https://github.com/better-auth/better-auth/commit/9ea7eb1eab28d50d40836ab4e2cbe5a81c4da1aa), [`a844c7d`](https://github.com/better-auth/better-auth/commit/a844c7dd087715678787cb10bf9670fad46e535b), [`ab4c10f`](https://github.com/better-auth/better-auth/commit/ab4c10fbc09defcd851d614acecc111cc114b543), [`a61083e`](https://github.com/better-auth/better-auth/commit/a61083e023163d0a14d9e886ce556ba459677428), [`e64ff72`](https://github.com/better-auth/better-auth/commit/e64ff720fb8514cb78aedd1660223d8b948284da)]:
  - @better-auth/core@1.6.6
  - better-auth@1.6.6

## 1.6.5

### Patch Changes

- Updated dependencies [[`938dd80`](https://github.com/better-auth/better-auth/commit/938dd80e2debfab7f7ef480792a5e63876e779d9), [`0538627`](https://github.com/better-auth/better-auth/commit/05386271ca143d07416297611d3b31e6c20e2f2a)]:
  - better-auth@1.6.5
  - @better-auth/core@1.6.5

## 1.6.4

### Patch Changes

- Updated dependencies [[`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4), [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09), [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - better-auth@1.6.4
  - @better-auth/core@1.6.4

## 1.6.3

### Patch Changes

- Updated dependencies [[`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45), [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f), [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f), [`6ce30cf`](https://github.com/better-auth/better-auth/commit/6ce30cf13853619b9022e93bd6ecb956bc32482d), [`f6428d0`](https://github.com/better-auth/better-auth/commit/f6428d02fcabc2e628f39b0e402f1a6eb0602649), [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7), [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af), [`c5066fe`](https://github.com/better-auth/better-auth/commit/c5066fe5d68babf2376cfc63d813de5542eca463), [`5f84335`](https://github.com/better-auth/better-auth/commit/5f84335815d75410320bdfa665a6712d3416b04f)]:
  - better-auth@1.6.3
  - @better-auth/core@1.6.3

## 1.6.2

### Patch Changes

- Updated dependencies [[`9deb793`](https://github.com/better-auth/better-auth/commit/9deb7936aba7931f2db4b460141f476508f11bfd), [`2cbcb9b`](https://github.com/better-auth/better-auth/commit/2cbcb9baacdd8e6fa1ed605e9b788f8922f0a8c2), [`b20fa42`](https://github.com/better-auth/better-auth/commit/b20fa424c379396f0b86f94fbac1604e4a17fe19), [`608d8c3`](https://github.com/better-auth/better-auth/commit/608d8c3082c2d6e52c6ca6a8f38348619869b1ae), [`8409843`](https://github.com/better-auth/better-auth/commit/84098432ad8432fe33b3134d933e574259f3430a), [`e78a7b1`](https://github.com/better-auth/better-auth/commit/e78a7b120d56b7320cc8d818270e20057963a7b2)]:
  - better-auth@1.6.2
  - @better-auth/core@1.6.2

## 1.6.1

### Patch Changes

- Updated dependencies [[`2e537df`](https://github.com/better-auth/better-auth/commit/2e537df5f7f2a4263f52cce74d7a64a0a947792b), [`f61ad1c`](https://github.com/better-auth/better-auth/commit/f61ad1cab7360e4460e6450904e97498298a79d5), [`7495830`](https://github.com/better-auth/better-auth/commit/749583065958e8a310badaa5ea3acc8382dc0ca2)]:
  - better-auth@1.6.1
  - @better-auth/core@1.6.1

## 1.6.0

### Minor Changes

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add optional version field to the plugin interface and expose version from all built-in plugins

### Patch Changes

- Updated dependencies [[`dd537cb`](https://github.com/better-auth/better-auth/commit/dd537cbdeb618abe9e274129f1670d0c03e89ae5), [`bd9bd58`](https://github.com/better-auth/better-auth/commit/bd9bd58f8768b2512f211c98c227148769d533c5), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`469eee6`](https://github.com/better-auth/better-auth/commit/469eee6d846b32a43f36b418868e6a4c916382dc), [`560230f`](https://github.com/better-auth/better-auth/commit/560230f751dfc5d6efc8f7f3f12e5970c9ba09ea)]:
  - better-auth@1.6.0
  - @better-auth/core@1.6.0

## 1.6.0-beta.0

### Minor Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add optional version field to the plugin interface and expose version from all built-in plugins

### Patch Changes

- Updated dependencies [[`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b)]:
  - better-auth@1.6.0-beta.0
  - @better-auth/core@1.6.0-beta.0
