# Changelog

Changes this fork makes on top of upstream Better Auth. Each package keeps its own `CHANGELOG.md` with upstream's history.

## Unreleased

Based on upstream's `next` branch at `19e30f1a7` (Better Auth 1.8.0-beta.11), with these upstream commits added on top:

- 14 of the 20 fixes `main` has and `next` does not have yet. The other six do not apply to `next` and are not included: #12854 (invalid client IDs and resource-less device codes answer without a 500), #12893 (one OTP code per identifier), #12850 (overlapping OAuth refreshes), #12789 (realm on the Basic challenge), #12907 (fresh user state for backup codes) and #12849 (docs).
- Three pull requests that are still open upstream: #12864 at `bbc46cc25` (the stored ID token is encrypted with `encryptOAuthTokens`), #12912 at `35adf8929` (allowed requests no longer extend the rate-limit window) and #12932 at `5d05186c6` (API key lists page in the database).

### Added

- A passkey as the second factor: with `passkey({ secondFactor: true })` and the two-factor plugin, an account with two-factor on is offered `"passkey"` after its password, and `authClient.passkey.verifySecondFactor()` takes the step with a security key or the device's authenticator. An account whose only second step is a passkey turns two-factor on in two calls: `twoFactor.enable({ method: "passkey" })` answers backup codes, and using the passkey while signed in is what turns it on. The sign-in answer carries `twoFactorBackupCodes`. `passkey({ disableSignIn: true })` refuses sign in by passkey alone, for keys that are a second step and nothing else. Without it, a passkey sign in to an account with two-factor on and a password must have verified its user (`USER_VERIFICATION_REQUIRED` otherwise). The step answers only the sign in a password left pending, only with a passkey of that account, under the same attempt cap and lockout as a code. The last passkey of such an account cannot be deleted while nothing else can take the step; the check reads the database, not a cached session, and holds when two deletes arrive together or when one arrives while the setup is being finished. Two setups started at once do not both stand (`SETUP_ALREADY_STARTED`).
- `session.cookieCache.claims`: derived claims carried in the cookie cache beside the session and the user, such as the person's role in their active organization. They are computed each time the cache is written and read by `getCookieCache` with no request and no query; with the `jwt` strategy and `jwt({ sessionCookieCache: true })` the reader needs only the public keys. This is what a proxy or middleware uses in place of Clerk's session claims.
- `@entro-auth/agent-auth`: the Agent Auth Protocol server plugin, vendored from better-auth/agent-auth 0.6.2 (`e89bd03`) and ported to this version. Agents register, request capabilities, get approved through device authorization or CIBA, and call capabilities with short-lived signed JWTs.
- `@entro-auth/iris`: handlers that run the Iris UI auth blocks on an Entro Auth client, without glue code. `signInHandlers(client, { methods })` returns the props of the `SignIn` block, and of the full-page `LoginCentered`, for the methods you name (`email-code`, `password`, `magic-link`, `passkey`, `social`); passwords work by email or username, with the reset email (`resetPasswordURL`) and the two-factor step (passkey, authenticator app, sent code, backup code). `signUpHandlers(client, options)` returns the props of the `SignupForm` block: it creates the account, asks for the address to be confirmed by link or by code when the server requires it, and maps extra user fields. `resetPasswordHandlers(client, token)` returns the props of the `ResetPassword` block, the page the reset email opens. `loadAccountProfile` and `accountProfileHandlers` back the `AccountProfile` block: the name, and a change of address that waits for its confirmation. `loadAccountSecurity` and `accountSecurityHandlers` load and change what the `AccountSecurity` block shows, for the sections you name: password, two-factor (by authenticator app, or by passkey with `twoFactorMethods`), passkeys, sessions and connected accounts. `loadOrganizationMembers` and `organizationMembersHandlers` do the same for the `OrganizationMembers` block: list the members of the active organization, invite, change a role, remove, and cancel an invitation. `loadOrganizations` and `organizationSwitcherHandlers` back the `OrganizationSwitcher`: the person's organizations, the one their session is in, and switching it. With `uploadPhoto`, `accountProfileHandlers` changes and removes the photo: your function stores the file and answers its URL, which is what the auth server keeps. Server errors reach the blocks as the message they show.
- `@entro-auth/capydb`: a database adapter for CapyDB built on `@capydb/drizzle`. With the `rls` option every auth query runs in a transaction that carries a row-level-security context; reads are retried after a scale-to-zero pause. `@entro-auth/capydb/kv` adds `capydbKvStorage`, a secondary storage on CapyDB K/V.

### Changed

- The docs site documents one release line, this fork's. Upstream's site also serves its 1.6 and 1.7 docs, cloned from its release branches at build time; those are not versions of this fork, so they are not built, and `pnpm build` in `docs` no longer needs the network.

- Renamed to Entro Auth. The main package is `entro-auth`, scoped packages are `@entro-auth/*`, and the CLI is `@entro-auth/cli`. `betterAuth()` is `entroAuth()`, `BetterAuth*` types are `EntroAuth*`, `BETTER_AUTH_*` environment variables are `ENTRO_AUTH_*`, and the default cookie prefix is `entro-auth`.

- The Drizzle adapter requires Drizzle ORM v1 (`drizzle-orm@1.0.0-rc.6` or later) and its Relations v2 API. `@entro-auth/drizzle-adapter` is now what upstream ships as `@better-auth/drizzle-adapter/relations-v2`; the Drizzle 0.x adapter and the `/relations-v2` entry point are gone. Generated schemas export `authRelations`, which has to be passed to `drizzle()`.
- `generate` and `init` write Drizzle schemas with the adapter's own generator, so both produce the v1 format.

### Fixed

- Two-factor: an authenticator app setup that was never finished is discarded when two-factor is turned on with a sent code. Its backup codes no longer pass the second step. Upstream keeps them.
- Two-factor: starting a setup while two-factor is already on leaves the account's backup codes as they are, and `enable` answers without `backupCodes`. Upstream replaces them at once, before the app is proved. New codes come from `generateBackupCodes`.
- Two-factor: two setups started at the same moment do not both stand, on the authenticator-app path as on the passkey one (`SETUP_ALREADY_STARTED`, 409). `twoFactor.userId` is now unique, which is a schema change: run the migration, after deleting extra rows if an account holds two. Upstream can leave two rows. Whether two-factor is on is read from the database wherever a setup is started, finished or discarded, and while it is off a row is an unfinished setup: `enable` starts it over where upstream answers `TOTP_ALREADY_ENABLED`. A setup is finished once: a proved row left behind with two-factor off is not turned on again by a code or a passkey, only by `enable` with the password.
- Passkey: deleting or renaming a passkey reads the session from the database, so a revoked session with a cached cookie can no longer change passkeys.
- Two-factor: changes to one account happen one at a time. `enable`, `disable`, `generateBackupCodes`, and the verify calls that finish a setup claim the account first; a second request at the same moment answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. Upstream lets two requests of the same person leave two-factor on over an app nobody proved.
- Passkey: removing a passkey and finishing a passkey setup happen one at a time for an account, under a short claim. Of two requests that remove an account's last two passkeys at once, one is refused, and nothing is put back or turned off again afterwards. A request that finds the account claimed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409). `secondFactor` refuses to start with `generateId: "serial"` and no secondary storage.
- Adapters: a row created with `forceAllowId` keeps a UUID of any version from 1 to 8. A version 7 id was replaced with a new one.
- Drizzle adapter: a `where` on a field name that only exists on the table object's prototype (for example `constructor`) is rejected before the query runs. Upstream has this check only in its Drizzle 0.x adapter.
- Agent Auth: enabling the plugin no longer removes the device authorization plugin's `/device/code` route. Its own device route was registered under the same endpoint name (`deviceCode`); it is now `agentDeviceCode` on `auth.api`, at the same `/agent/device/code` path.
- Agent Auth: creating the plugin starts no timer, so an auth instance can be created at module scope on Cloudflare Workers. The in-memory replay cache drops expired entries as new ones arrive.
- Drizzle adapter: a joined `findMany` without a filter works on drizzle-orm 1.0.0-rc.6, which rejects the `where: undefined` the adapter used to pass.
- Drizzle schema generator: a field without `required` is `NOT NULL`, a unique field no longer also gets a separate unique index, and a foreign key to a table with `disableMigration` no longer emits a reference to a table that is not in the file. Upstream has these fixes only in its Drizzle 0.x generator.

### Removed

- Prisma and MongoDB: the `prisma-adapter` and `mongo-adapter` packages, the CLI's Prisma schema generator and the Prisma and MongoDB choices in `init`.

- Usage telemetry: the `@better-auth/telemetry` package, the `telemetry` option, the `BETTER_AUTH_TELEMETRY*` environment variables and the CLI's telemetry events.
- The `stripe`, `scim`, `electron` and `redis-storage` packages, with their docs pages.
- The `demo/` apps and the `e2e/` suites.
