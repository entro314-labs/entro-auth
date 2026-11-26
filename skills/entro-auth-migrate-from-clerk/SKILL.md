---
name: entro-auth-migrate-from-clerk
description: Move a production app from Clerk to Entro Auth (@entro314labs/entro-auth) without losing users or the data keyed on them. Covers the assessment of where the app stores the Clerk user ID, the rule that the new user.id equals the Clerk user ID, path A (Clerk export plus the migration script in the Clerk guide, with bcrypt passwords, provider accounts and TOTP), path B (seeding users from the app's own user table with idempotent SQL), why emailVerified decides provider linking, the cutover runbook with backup, rehearsal and rollback, and what breaks at cutover. Use when the user mentions migrating, switching or moving off Clerk, importing Clerk users, keeping Clerk user IDs, or planning the production cutover from Clerk to Entro Auth.
---

# Entro Auth: migrating from Clerk

Source of truth: `docs/content/docs/guides/clerk-migration-guide.mdx`, account linking in `packages/entro-auth/src/oauth2/link-account.ts` and `docs/content/docs/concepts/users-accounts.mdx`, ID handling in `packages/core/src/db/adapter/get-id-field.ts`, and the email OTP plugin in `packages/entro-auth/src/plugins/email-otp/`. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`; this skill describes `1.8`.

Labels in this skill: **observed** (seen in a command result, code or test in a real cutover), **asserted** (stated during a real cutover, never exercised), **not tested**, and **not verified** (could not be confirmed in the Entro Auth repository: operator tooling and Clerk behavior).

## The rule
The new `user.id` must equal the Clerk user ID. Everything the app owns is keyed on it. If the carryover is skipped, a returning user who signs in by emailed code gets a new ID and an empty account, or the insert fails on their email. **observed**

## 1. Assess before touching anything
List every place that holds the Clerk user ID or depends on a Clerk session. Grep for `@clerk/` imports, `clerk`, `userId`, and stored IDs with Clerk's `user_` prefix (the prefix, the helper names and the webhook event names are Clerk's, **not verified** here). Check:
1. Profile and settings tables (for example a `clerk_user_id` column), and every foreign key to them.
2. Billing customers whose external or reference ID is the Clerk ID.
3. Clerk webhooks that create or update rows (user created or updated events). Replace them with Entro Auth `databaseHooks` (`docs/content/docs/concepts/database.mdx`) and disable the endpoint in Clerk.
4. Released native or desktop builds that send Clerk tokens to your API.
5. OAuth or MCP clients (for example AI assistant connectors) authorized through Clerk.
6. Organizations. The Clerk guide does not migrate them; plan that with the organization plugin (`docs/content/docs/plugins/organization.mdx`) separately.
7. Which sign-in methods users have today: password, providers, emailed codes, TOTP, phone.

Write the result down. It decides the path and fills the "what breaks" table in `references/cutover.md`.

## 2. Preconditions for keeping the ID
- Keep the default string IDs. With `advanced.database.generateId: "uuid"`, a Clerk ID such as `user_2abc...` is not a valid UUID and is replaced by a new one, with only a log warning. With `"serial"` the ID becomes a number and a non-numeric value is dropped. See `packages/core/src/db/adapter/get-id-field.ts`.
- Inserting a user with your own ID through the adapter needs `forceAllowId: true`. Without it the ID is ignored.
- Store emails lowercased. The email lookup lowercases its input and compares it with the stored value (`packages/entro-auth/src/db/internal-adapter.ts`), so a row stored as `Person@Example.com` is not found by Postgres equality, and that user gets a new account.
- Run `npx @entro314labs/entro-auth-cli@latest migrate` (built-in Kysely adapter) or `generate` (Drizzle and others) with every plugin you will ship, before any import.

## 3. Choose a path
| | A. Clerk export and script | B. Seed from your own user table |
| --- | --- | --- |
| Source | Clerk dashboard CSV plus the Clerk API | A table in your app holding the Clerk ID and email |
| Passwords | Kept (bcrypt hash and verify) | None. Users return by emailed code, a provider, or a password reset |
| Provider accounts, TOTP | Migrated | Not migrated. A provider links again by verified email |
| Needs | `CLERK_SECRET_KEY` and the export | Email OTP or password reset turned on, and an email sender |
| Fits | Many users, password-heavy | Few users, or an app that already signed in by code |

## 4. Path A: Clerk export and the migration script
Follow `docs/content/docs/guides/clerk-migration-guide.mdx`. Don't copy its script into this app unchanged; read it and adapt it. What it does:
1. Configures `emailAndPassword` with custom `password.hash` and `password.verify` that use bcrypt, because Clerk hashes with bcrypt and Entro Auth uses scrypt by default.
2. Adds the same social providers Clerk had under `socialProviders`, and plugins as needed: admin, two-factor, phone number, username.
3. Reads the CSV export and pages the Clerk users API for images, timestamps, bans and external accounts.
4. Creates each user with `forceAllowId: true` and the Clerk `id`, `emailVerified` from `verified_email_addresses`, and plugin fields when those plugins are on.
5. Creates a `credential` account holding the Clerk `password_digest`, and one account per external account, with `providerId` taken from the Clerk provider minus the `oauth_` prefix and `accountId` set to the provider user ID.
6. For TOTP, writes a `twoFactor` row with the secret marked `base32:` and encrypted with the instance secret, plus new backup codes (the export has no backup codes).

Adapt before running:
- The script encrypts TOTP secrets and backup codes with the instance secret. Run it with the production `ENTRO_AUTH_SECRET`, or migrated TOTP will not verify.
- Lowercase `primary_email_address` (see section 2).
- The script sets `emailVerified` when the user has any verified address, but stores the primary address. Set it true only when the primary address is in `verified_email_addresses`.
- The script reads `password_hasher` but never checks it. Confirm it is bcrypt for every row before storing `password_digest`; skip or flag other hashers.
- Account inserts have no existence check, so a re-run after a partial failure creates duplicates or fails. Make it resumable, or restore the backup and run it again from the start.
- Users whose Clerk email is unverified are created with `emailVerified: false`. If one of them later signs in by emailed code or magic link, Entro Auth deletes that user's accounts (the migrated password and provider links) and sessions before marking the address verified (`packages/entro-auth/src/db/revoke-unproven-account-access.ts`). That is intended. Tell those users, or exclude them.
- The guide uses Bun file APIs and `process.exit`. It is a one-off script; run it with whatever your app uses for scripts.
- All active sessions end at cutover (the guide's own warning).

## 5. Path B: seed from your own user table
Full SQL, preconditions and tests: `references/seed-from-app-table.md`. In short:
1. One idempotent insert that gives each profile a user row whose `id` is the Clerk ID the profile already holds, lowercased email, no password, and `emailVerified` true only when Clerk verified that address.
2. Skip rows that already exist by ID or by email, so running it twice is safe.
3. Users come back by:
   - an emailed code (`emailOTP` plugin, sign-in at `/sign-in/email-otp`): the plugin finds the user by email and signs them into the existing ID;
   - a provider: linked to the existing ID by verified email (section 6);
   - a password reset (`requestPasswordReset`, needs `sendResetPassword`): the request is sent to a user with no password, and the reset creates the `credential` account (`packages/entro-auth/src/utils/password.ts`).
4. Set the email OTP option `disableSignUp: true` if new users must not sign up by code. A carried-over user is found by email either way and is not re-created.

## 6. Why `emailVerified` decides provider linking
A provider sign-in whose email matches an existing user who has no account for that provider is linked only when all of these hold (`packages/entro-auth/src/oauth2/link-account.ts`, around lines 342-366):
- the provider says the email is verified, or the provider is in `account.accountLinking.trustedProviders`;
- the local user's `emailVerified` is true, unless `requireLocalEmailVerified: false` (default `true`; keep it);
- `accountLinking.enabled` is not `false` and `disableImplicitLinking` is not `true`.

Otherwise the sign-in fails with `account_not_linked`. `trustedProviders` only waives the provider-side check, never the local one. So a carried-over user seeded with `emailVerified: false` cannot come back through Google or Apple until they verify the address (an emailed code does that).

With the two-factor plugin on and `enforceOn: "all"` (the default), a provider is never linked implicitly to an account with two-factor on. The sign-in is refused with `PROVIDER_NOT_LINKED` (403); the user signs in another way, passes the second step, and calls `linkSocial`. See `docs/content/docs/plugins/2fa.mdx`. Handle both codes on the error page.

**Not tested:** Apple "Hide My Email". Apple returns a private-relay address, which will not match the carried-over email. With `disableImplicitSignUp` the sign-in is refused; without it a new, empty account is made. Check this before promising users that Apple brings them back to the old account.

## 7. Cutover
Runbook, generic commands and the "what breaks" table: `references/cutover.md`. The order that matters:
1. Freeze the branch; deploy from a clean checkout of the merged commit.
2. Back up production with one copy off the machine.
3. Rehearse schema, carryover and the previous build on a restored copy. Check counts and orphans.
4. Set production env: `ENTRO_AUTH_SECRET` (new, random, never the dev value), `ENTRO_AUTH_URL`, provider credentials.
5. Apply the schema, then the carryover (script or SQL), then deploy once. Re-run the idempotent seed and the orphan check after the deploy, for users who signed up through Clerk in between.
6. Health check, then one real sign-in per method.
7. Roll back by promoting the previous deployment. Remove Clerk keys only after the rollback window.

## Checks
- `select count(*)` of profiles with no user row by ID is zero, on the rehearsal copy and in production.
- One real sign-in per method lands on the Clerk ID: the session's `user.id` equals the profile's Clerk ID.
- The app's own data shows up for that user (profile, billing, owned rows).
- A provider sign-in for a carried-over user links instead of failing with `account_not_linked`.

## Common mistakes
- Letting Entro Auth generate IDs for migrated users, or setting `generateId` to `"uuid"` or `"serial"`.
- Setting `emailVerified` true for addresses Clerk never verified. Whoever registered that address in Clerk keeps the account, and the real owner's later provider sign-in is linked into it (the same risk `docs/content/docs/plugins/sso/provisioning.mdx` describes for SSO).
- Storing mixed-case emails.
- Deploying code that expects the new schema before applying it.
- Running the Path A script with a different secret than production uses.
- Removing the Clerk webhook route while Clerk still sends to it, or removing Clerk keys before the rollback window ends.
- Treating "the provider's sign-in page opened" as proof that sign-in works. Only a completed sign-in proves the token exchange.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test` with the `emailOTP` plugin, and pass `emailOTPClient()` in `clientOptions.plugins`. Seed a user through the returned `db` with `forceAllowId: true`, sign in by code, and assert that the session's `user.id` equals the seeded Clerk-style ID and that only one user has that email. Test the SQL itself against your own Postgres: `testWith: "postgres"` points at the repository's Docker database, not yours. Both patterns are in `references/seed-from-app-table.md`.

## Other migrations
Pointers only: `docs/content/docs/guides/auth0-migration-guide.mdx`, `docs/content/docs/guides/supabase-migration-guide.mdx`, `docs/content/docs/guides/workos-migration-guide.mdx`, `docs/content/docs/guides/next-auth-migration-guide.mdx`. The ID rule, the `emailVerified` rule and the cutover runbook apply to all of them.
