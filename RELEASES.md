# Releases

What each release of the `@entro314labs/entro-auth*` packages changed, collected from the packages' changelogs by `scripts/release-notes.mjs`. Upstream's history and this fork's differences are in each package's `CHANGELOG.md` and in `CHANGELOG.md`.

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

- 21b2cd0: The OpenAPI reference page shows Entro Auth's padlock mark as its favicon instead of Better Auth's.

  Packages: `entro-auth`

- 887fef2: An "Invalid URL" error now carries the original `TypeError` as its `cause`.

  Packages: `fetch`

- @entro314labs/entro-auth-oauth-provider@1.8.0-rc.14

  Packages: `mcp`

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

  Packages: `agent`, `agent-auth`, `agent-cli`, `cli`

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

  Packages: `agent-auth`, `api-key`, `capydb`, `ciba`, `cimd`, `cli`, `cloudflare`, `core`, `drizzle-adapter`, `entro-auth`, `expo`, `i18n`, `iris`, `kysely-adapter`, `mcp`, `memory-adapter`, `oauth-provider`, `opsisid`, `passkey`, `sso`, `tanstack-start`, `test-utils`

- e57df15: Entro Auth no longer depends on `better-call`, `@better-fetch/fetch` or `@better-auth/utils`. They are part of this repository now: `@entro314labs/entro-auth-call` (from better-call 1.4.6) and `@entro314labs/entro-auth-fetch` (from @better-fetch/fetch 1.3.3) are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `betterFetch`, `createHash`, …).
  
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

- e57df15: Error messages, the error page and the CLI link to this fork's site, `https://auth.entro314.com`, instead of better-auth.com. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.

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

- 72bbf12: `init` no longer ends by offering to open an onboarding page on Better Auth's hosted dashboard, a service unrelated to Entro Auth.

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

- 62ef843: Bring in the fixes Better Auth released in 1.7.28 and merged to its `next` branch through 2026-11-25.
  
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
