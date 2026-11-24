# Backlog

Known limits that were looked at and left, with what would have to change to lift them.

## A passkey whose delete the database does not confirm stays marked

If the database refuses or never answers a passkey delete, for example because a row elsewhere still points at it, that passkey stays marked. It still signs in, and no other passkey of the account can be removed until its removal goes through. An error cannot tell a delete that was refused from one that is still on its way, so the mark is only cleared when a delete comes back without an error.

- Where: the announcement in the account's claim (`packages/entro-auth/src/plugins/two-factor/claim.ts`, `removing` / `removingPasskey` / `removedPasskey`) and the delete guard (`packages/passkey/src/second-factor-guard.ts`, `PASSKEY_REMOVAL_PENDING`).
- What it would take: a way to tell the two cases apart, such as a delete the database can be asked about afterwards, or adapters that run the claim and the delete in one transaction. Short of that, the options are a second announcement slot, so other passkeys can still be removed, and refusing sign-in with a marked passkey.
- Added 2026-11-24.

## Found by the first dogfood (BizAtlas, 2026-11-24)

BizAtlas replaced Clerk with the packages as published (`1.8.0-beta.11`): TanStack Start on Cloudflare Workers, CapyDB, a Python API that verifies the JWT, the Iris blocks in Greek. None of these is fixed yet. Each says where it was seen and what would close it.

### Bugs

- **`verify-totp` answers a stale user when it finishes a setup.** The response carries `twoFactorEnabled: false` although two-factor is on afterwards (the next sign-in asks for the second step). Close: answer the user as written, with a test on the response.
- **The CLI cannot be run with `pnpm dlx`.** `pnpm dlx @entro314labs/entro-auth-cli generate` stops with `ERR_PNPM_DLX_MULTIPLE_BINS`: the package has the binaries `entro-auth` and `auth`, and neither is named after the package. `npx` picks one and works. Close: add a binary named `entro-auth-cli`, or document `pnpm --package=@entro314labs/entro-auth-cli dlx entro-auth`.
- **Without a client address every visitor shares one rate limit.** On Workers nothing is configured to read `cf-connecting-ip`, so all attempts land in the bucket `no-trusted-ip` and three wrong passwords by anyone lock sign-in for everyone for the window. A warning is logged, once. Close: name the header in the Cloudflare docs at the least; consider reading `cf-connecting-ip` when the runtime is Workers.

### The CapyDB adapter on Workers

- **The documented setup fails under parallel requests.** `const db = createDb()` and `export const auth` at module level share one socket between requests, which a Worker refuses: 3 of 4 parallel requests answered 500. What works is one client and one auth instance per request, closed after (`withAuth` in BizAtlas `app/web/src/server/auth.ts`). Close: a Workers section in `adapters/capydb.mdx` with that pattern, or a helper in the package.
- **The generator needs an exported `auth`, which a per-request setup does not have.** BizAtlas keeps a second file (`auth.cli.ts`) that builds the configuration on a client that never connects. Close: document that, or let `generate` take a function.
- **The example imports `./auth-schema` before the generator has written it.** The first `generate` needs a configuration without the import. Close: say so in the steps.
- **Tables can only land in `public`, under `user`, `account`, `session`.** The Drizzle generator has no Postgres schema option. An app with its own `account` table gets two meanings of the word. Close: a `schema` option that emits `pgSchema(...)`.
- **A connection per request costs about seven round trips before the first query.** 0.8 to 1.7 s from a laptop at 90 ms, and every mutating request took about 5 s there (connection, rate-limit read and write, claim take and release, the change). Not measured from Cloudflare. Close: count the round trips per endpoint, document which requests reach the database and how to avoid it (next three entries, Hyperdrive), and measure one deployed app.
- **`session.cookieCache` saves nothing while the JWT plugin is installed.** Every `/get-session` answer carries a `set-auth-jwt` header, which reads the `jwks` table: 1.3 s per call until `disableSettingJwtHeader` was set, 13 ms after. Neither doc page says so. Close: say it on both pages; consider not signing a token nobody asked for.
- **Rate limiting with database storage is not exercised in development.** It is on in production only, so a missing `rate_limit` table or a wrong address header shows up after the deploy. Close: document `enabled: true` for database storage, or warn at start.
- **No recipe for an app that renders on the server and calls another API.** Signing a token per page view took 3.5 s against 0.5 s for an anonymous page. BizAtlas keeps the JWT in a short-lived cookie the browser writes, as Clerk does, and signs one in the Worker only when the cookie has none. Close: a section in `plugins/jwt.mdx`, or a helper.
- **A session JWT outlives the user it names.** BizAtlas's API accepted the token of an erased account for the rest of its 15 minutes and recreated the account, until it checked that the user exists. The JWT page tells a verifier to check signature, issuer and audience only. Close: say that a resource server sharing the database should check the user, and that one which does not accepts a deleted user's token until it runs out.
- **The main entry pulls Kysely dialects into the bundle.** `@entro314labs/entro-auth/minimal` drops them; the CapyDB and Drizzle pages do not mention it. The auth chunk is still 2.3 MB (512 KB compressed). Close: use `/minimal` in the adapter examples and look at what the rest of the chunk is.

### Translations

- **No Greek locale**, and the 22 built-in locales translate the 35 core codes only: no two-factor or passkey message exists in any language. BizAtlas carries its own dictionary (`app/web/src/server/auth-messages.ts`, 44 codes). Close: add `el` from it, and extend the locales to the plugin codes.
- **The Iris blocks show the server's message, not their own label**, for a wrong password and the like, so translating the block is not enough. The Iris page mentions the i18n plugin in its last paragraph only. Close: move that up to the sign-in section.
- **A session is named from its user agent in English** ("Chrome on macOS") by `@entro314labs/entro-auth-iris`, with no way to translate it. Close: an option beside `formatDate`.

### Iris UI (its own repository)

- **Default labels name other products**: "Sign in to CapyDB" and "CapyDB member" in SignIn, another app's name in the SignupForm region label, and a sample person as the name placeholder. An app that overrides only some labels ships them.
- **"Remembered for 30 days"** is the SignIn default; Entro Auth sessions last 7 days by default.
- **SignupForm cannot leave out the terms sentence or the product-updates checkbox.** An app without those pages gets two links that only announce themselves, and without the user field a checkbox that is ignored. BizAtlas stores the choice in a user field and has no pages for the links.
- **The "Show password" button cannot be translated** through the `labels` of SignIn or SignupForm.
- **SignIn is a card with its own title**, so it does not fit inside Iris `DialogContent` (a card in a card, two titles). BizAtlas made a page instead. Close: say so, or give a bare-dialog recipe.
- **`shadcn add` stops at an overwrite prompt** when a block shares a file with what is installed; `--yes` does not answer it, and without a terminal the command ends there (`yes n |` gets past it).
- **To confirm by hand:** with the fields filled by browser automation, the first click on "Create account" submitted nothing and the second did. Possibly a layout shift on blur.

### Not exercised

Passkeys (registration, sign-in, second step) were not run: the headless browser had no authenticator. Nothing was deployed, so the gate, the Cloudflare address header and the round trips from the edge are untested there. Single sign-on, emailed codes and password reset are not configured in BizAtlas (no mail sender).
