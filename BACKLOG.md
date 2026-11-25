# Backlog

Known limits that were looked at and left, with what would have to change to lift them.

## A passkey whose delete the database does not confirm stays marked

If the database refuses or never answers a passkey delete, for example because a row elsewhere still points at it, that passkey stays marked. It still signs in, and no other passkey of the account can be removed until its removal goes through. An error cannot tell a delete that was refused from one that is still on its way, so the mark is only cleared when a delete comes back without an error.

- Where: the announcement in the account's claim (`packages/entro-auth/src/plugins/two-factor/claim.ts`, `removing` / `removingPasskey` / `removedPasskey`) and the delete guard (`packages/passkey/src/second-factor-guard.ts`, `PASSKEY_REMOVAL_PENDING`).
- What it would take: a way to tell the two cases apart, such as a delete the database can be asked about afterwards, or adapters that run the claim and the delete in one transaction. Short of that, the options are a second announcement slot, so other passkeys can still be removed, and refusing sign-in with a marked passkey.
- Added 2026-11-24.

## Found by the first dogfood (BizAtlas, 2026-11-24)

BizAtlas replaced Clerk with the packages as published (`1.8.0-beta.11`): TanStack Start on Cloudflare Workers, CapyDB, a Python API that verifies the JWT, the Iris blocks in Greek.

### Fixed the same day

Unreleased until the next version is published; each has a changeset.

- `verify-totp` answered a stale user and the token of the session it had just replaced when it finished a setup. Inherited from upstream.
- The CLI could not be run with `pnpm dlx`: the rename had scoped the command's name. Commands are `entro-auth`, `entro-auth-cli` and `auth`.
- New package `@entro314labs/entro-auth-cloudflare`: `perRequest` (one connection and auth instance per request; the module-level setup fails under parallel requests on Workers) and the `cloudflare()` plugin (the visitor's address from `CF-Connecting-IP`; without it every visitor shared one rate limit).
- New package `@entro314labs/entro-auth-tanstack-start`: `authHandlers`, and `sessionToken` / `tokenStore`, which keep one JWT between the browser and the server instead of signing one per rendered page.
- Docs: the Cloudflare guide says what a request costs and how to keep page views off the database (cookie cache, the JWT header on `/get-session`, rate-limit rules, `enabled: true` with database storage) and how to give the schema generator a config of its own; the CapyDB page warns about module scope on Workers; the JWT page says a token outlives its session and user; the Iris page says the blocks show the server's messages.
- A Greek locale (`el`), and `formatDevice` for the session names of the Iris handlers.

BizAtlas moves onto the two packages once they are published: the change is saved as `.nope/entro-auth-packages.patch` in its `feat/entro-auth` worktree (9 files, 200 lines fewer), and was run in the Worker against packed tarballs.

### Still open

- **Correction:** an earlier version of this list said the first `generate` fails because the config imports `./auth-schema` before it exists. It does not: the CLI recognizes that import (`packages/cli/src/utils/get-config.ts`, `resolvesMissingOutputModule`), checked by running it. The claim was never tested during the dogfood.
- **Tables can only land in `public`, under `user`, `account`, `session`.** The Drizzle generator has no Postgres schema option. Close: a `schema` option that emits `pgSchema(...)`.
- **Round trips are unmeasured from Cloudflare.** A connection per request costs about seven before the first query (0.8 to 1.7 s from a laptop at 90 ms; about 5 s per mutating request there). Close: count them per endpoint and measure one deployed app, with and without Hyperdrive.
- **The auth chunk of a Worker is 2.3 MB (512 KB compressed)**, with `/minimal`. Close: look at what it holds.
- **The built-in locales translate the 35 core codes only.** No two-factor or passkey message exists in any of the 23 languages. BizAtlas carries its own Greek for them (`app/web/src/server/auth-messages.ts`). Close: extend the locales to the plugin codes.
- **`set-auth-jwt` is still signed on every `/get-session`** unless turned off. Documented now; changing the default would drift from upstream.

### Iris UI (its own repository)

- **Fixed in the Iris UI checkout, not yet pushed** (pushing publishes its site): `SignupForm` takes `productUpdatesChoice` and `terms` to leave those parts out, and `SignIn` and `SignupForm` take `labels.showPassword` / `labels.hidePassword`. A seam test covers them (`packages/iris/seam/signup-form.test.tsx`).
- **Default labels are sample copy from the owner's other products**, on purpose (Iris UI `docs/demo-world.md`): "Sign in to CapyDB", "CapyDB member", another product's name in the SignupForm region label, "Remembered for 30 days". An app that overrides only some labels ships the rest, and Entro Auth sessions last 7 days by default, not 30. Open question for the design system: neutral words when a block runs real handlers, or a note in each block's docs to replace them all.
- **`shadcn add` stops at an overwrite prompt** when a block shares a file with what is installed; `--yes` does not answer it, and without a terminal the command ends there (`yes n |` gets past it).
- **To confirm by hand:** with the fields filled by browser automation, the first click on "Create account" submitted nothing and the second did. Possibly a layout shift on blur.

### Not exercised

Passkeys were run on 2026-11-25 in the BizAtlas Worker, in a headless Chrome with a virtual authenticator: registration, sign-in with the passkey alone, two-factor turned on with it, and the second step after a password. Nothing was deployed, so the gate, the Cloudflare address header in production and the round trips from the edge are untested there. Single sign-on, emailed codes and password reset are not configured in BizAtlas (no mail sender).

## Found by the second dogfood (Nami, 2026-11-25)

Nami (Next.js and Expo, raw postgres-js, an MCP server) was rebuilt on Entro Auth on a branch: the Kysely adapter in a Postgres schema of its own, emailed codes, Google and Apple, two-factor with an authenticator app, the Expo client, and the MCP authorization server. Nothing here is fixed in the fork yet; Nami works around each one in its own configuration.

### Security

- **An unverified sign-up keeps its password after someone else verifies the address.** `/sign-up/email` with `requireEmailVerification` stores the password on an unverified account. If the address's owner later confirms it with `/email-otp/verify-email` (their own repeated sign-up answers a fake 200, sends no new code and does not replace the password), the first registrant's password still signs in. `/sign-in/email-otp` does clear the password on first verification; `verify-email` and a repeated sign-up do not. Fix: clear or replace the credential of an unverified account whenever the address is verified without proof of that password, and on a repeated sign-up before verification.
- **Two-factor gates only password sign-in.** The sign-in gate matches `/sign-in/email`, `/sign-in/username` and `/sign-in/phone-number`. With email OTP, magic links or social providers on, an account with two-factor enabled gets a full session from an emailed code or a provider callback. Nami reused the plugin's own gate handler with a wider matcher (`/sign-in/email-otp`, `/sign-in/social`, `/callback/:id`), which works because the gate set is keyed on the handler. Fix: gate every path that creates a session, or make the matcher an option.
- **Codes checked for a live session are not counted.** `/two-factor/verify-totp` and `verify-backup-code` accept a signed-in session, and the attempt cap and account lockout count only codes given at a sign-in challenge. A stolen session can guess without limit beyond the per-IP rate limit.
- **A provider account is linked before the second step is passed.** The link to the matching local account is made in the callback, before the two-factor gate holds the session back, so a sign-in that never completes still leaves the provider linked.
- **A provider profile with an unverified email makes an account and a session.** `disableImplicitSignUp` with `requestSignUp` gates who may sign up, but nothing requires the provider to have verified the address. Nami refuses in `databaseHooks.user.create.before`.
- **Endpoints without a fresh-session or password requirement:** `/two-factor/get-totp-uri` when `allowPasswordless` is on, `/link-social`, `/unlink-account`, the email-change endpoints (core and email OTP), and the session revocations. A stolen day-old session can change the address by a code sent to the new address and then reset the password by code.

### Sessions and step-up

- **No step-up primitive.** Freshness is `session.createdAt` only, so proving again means signing in again: a new session row, and the old one to clean up. With two-factor on it is worse: the first step clears the live session cookie, which is lost for good if the second step is abandoned. A code checked for a live session does not refresh freshness either. Wanted: one endpoint that takes a password, an emailed code or a second-factor code and marks the current session fresh.
- **`/list-sessions` needs a fresh session and returns every session token**, and `/revoke-session` takes a token, not an id. An account screen cannot list devices without re-authenticating, or revoke one without holding its token.
- **No endpoint sets a password from a fresh session.** `/change-password` needs the current one, and `setPassword` is server-only and refuses when one exists. An account made by an emailed code can only get a password through the reset flow.
- **`/delete-user` with a stale session answers 400 `SESSION_EXPIRED`**, where `freshSessionMiddleware` answers 403 `SESSION_NOT_FRESH` for the same condition.
- **The origin check is off under `NODE_ENV=test`**, so an application's test of `trustedOrigins` passes whatever the configuration says, unless it sets `advanced.disableOriginCheck: false`.

### Providers, OAuth and MCP

- **A held-back callback gives the page nothing to go on.** When the two-factor gate holds a `/callback/:id` sign-in, the response is still the redirect to `callbackURL`; the JSON `twoFactorRedirect` is lost. The Expo deep link has the same blind spot.
- **An authorization request waiting at the login page resumes by itself only after `/sign-in/email`.** After a social callback or a second step the application has to call `/oauth2/continue` itself.
- **Metadata documents** are served without CORS headers and with `max-age=15`, the protected-resource document has no option for `resource_name` or `resource_documentation`, and with an issuer that has a path the application must itself serve the well-known routes under that path; the docs do not list them.
- **Apple's client secret** has to be signed and re-signed by the application. Accepting the team id, key id and private key and signing internally would remove that.
- **No waitlist or invitation feature.**

### Adapters, CLI and i18n

- **The Kysely adapter cannot share a postgres-js client that returns timestamps as strings.** Sign-up fails with `FAILED_TO_CREATE_USER`. It needs a client of its own.
- **`generate` for Kysely connects to the database** and prints a bare `ECONNREFUSED` when it cannot, and it writes plain `CREATE` statements. An `--if-not-exists` flag would suit a project with one repeatable schema file.
- **Locale packs cover core codes only.** The email OTP and two-factor refusals come back in English (the same item as in the first dogfood). An `APIError` thrown from another plugin's before-hook is not translated at all.
- **The i18n cookie strategy** matches the cookie's value to a locale key exactly; a site whose cookie holds a tag (`el-GR`) needs the callback strategy.
- **The client's `$fetch` error type has no `code`**, though the body carries it.

### Expo

- **No helper for a bearer token.** An app whose API calls carry `Authorization` has to parse the string `getCookie()` returns, know both cookie names and decode the value.
- **The Expo guide** is written for SDK 55, recommends a `Cookie` header for the app's own API calls without mentioning the bearer plugin, and says nothing about `Accept-Language` for localized emails.
- **The bearer plugin's docs** do not say whether `set-auth-token` is the signed value, or that `requireSignature` needs it.

### Not exercised

- Google and Apple with real credentials, a phone or simulator, Claude.ai itself, and a transaction pooler.
