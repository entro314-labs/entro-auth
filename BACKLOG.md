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
