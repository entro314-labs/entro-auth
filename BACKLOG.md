# Backlog

Known limits that were looked at and left, with what would have to change to lift them.

## Upstream sync (2026-11-26)

`main` holds Better Auth's `next` through `42ca3f251`, plus `fcd3cbf4a` (#12975) from its `main`. The next sync starts from there: rename both trees with `scripts/entro-rename.mjs` and merge the difference, since `next` carries merged forms of the fixes made on `main` and single picks conflict with each other.

- The branches `upstream-base` and `upstream-renamed` were not moved; they still stand at the sync before this one.
- Upstream's `replaceSession` (#12955) is left out on purpose: two-factor here renews the session in place.
- The tests that need the Docker Postgres and MySQL databases were run after the sync and pass.

## Found by moving the remaining Clerk applications over (from 2026-11-28)

The owner's other applications leave Clerk one at a time. What each one finds goes here, and is fixed here where it is a fault or a gap of the library, not worked around in the application.

### mpath (Next.js and Expo, raw postgres-js, invitation-only)

Fixed, each with a changeset:

- **The CLI refused a config that imports `server-only`.** Every Next.js application's config does, directly or through the database and mail modules it imports, and the CLI asked for the import to be taken out. Both marker packages are aliased to an empty module while the config is read (`packages/cli/src/utils/marker-modules.ts`).
- **A native app could not answer a captcha.** The server asks every caller, and an app has no page to run the widget on. The one community package for React Native loads the challenge from its author's own domain, which the site key then has to allow. The Captcha plugin now serves the page itself (`challengePage`, `GET /captcha/challenge`), with the reader for its messages in `client/plugins`. Cloudflare Turnstile only; run against the server and a stand-in for the widget, not yet in a web view on a device.

Confirmed, no change needed:

- **`datesAsStrings` on the built-in Kysely adapter, sharing the application's own postgres-js client.** mpath's client hands every timestamp over as an ISO string; sign-up, sign-in by password and by code, reset and deletion all ran against Postgres 18 on that one client. This was only proved against a stand-in before.
- **`generate --if-not-exists` on a real Postgres.** Its output was applied twice to a database and is the schema's sign-in section as written.
- **Sign-up with a password, by invitation only.** With the waitlist closed, `/sign-up/email` is open to the invited address alone and makes a verified account, so `emailAndPassword.disableSignUp` is not needed to keep unproven passwords out. With `requireEmailVerification` the sign-up answers no session: the application signs in afterwards.

Found at its cutover (2026-11-28), none of them faults of the library:

- **A profile table can hold people Clerk no longer has.** mpath's had a live row whose Clerk user was gone. Seeding every row would have given it a way in. The Clerk guide now says to seed only the ids Clerk still lists.
- **A real captcha cannot be passed by an automated browser**, headless or headed, so a production check of the sign-in form is a person's to make. What can be scripted there: everything behind the form, with a throwaway account and a code planted in the `verification` table (`sign-in-otp-<email>`, value `<code>:0`).
- **The session cookie in production** is `__Secure-entro-auth.session_token`, 7 days, HttpOnly, Secure, SameSite=Lax; the invitation cookie is `__Secure-entro-auth.invitation`. Seen on Vercel behind the CapyDB pooler, with `datesAsStrings` on the application's own client.
- **The hosted challenge page** answered `interactive`, `idle` and `error` (code 600010) to an automated Chrome with the real key, and a token with Cloudflare's test key.

Left as it is, written down:

- **An emailed code is still sent to an address without an invitation.** The refusal comes when the code is used. An application that wants none sent sets `disableSignUp` on the code plugin and signs invited people up another way; the waitlist page says so now.
- **A Clerk migration that keeps ids needs no library support** when the accounts are seeded in SQL from the application's own user table (Path B of the Clerk guide): one `INSERT ... SELECT` into the user table, in the same migration that creates it.

### epafi (FastAPI backend, two Next.js applications, invitation-only, five languages)

Fixed, each with a changeset:

- **Every application wrote the same widget handling.** Three copies by the second migration (mpath, epafi, epafi's admin console): load Turnstile's script, hold a token, hand it over as a header, ask for the next, time out. It is `createTurnstileWidget` in `client/plugins` now. The applications still carry their copies; they move to it when they next take a release.
- **Every application with an API of its own wrote the same token cache.** The `jwt` plugin's token goes with each API request, and asking the session for one per request is a round trip each. `authClient.getJwt()` keeps it until shortly before it runs out. Same note: epafi's two copies move to it later.

Confirmed, no change needed:

- **A backend in another language checks the `jwt` plugin's token against the `jwks` table**, read straight from the shared database (`publicKey` is the JWK as JSON text, `alg` beside it): a FastAPI service with PyJWT did, with issuer and audience both the auth server's `baseURL`. `definePayload` carried `email` and `email_verified`; the token's `sub` is the user id.
- **A second application on another host signs in through a rewrite.** The admin console rewrites `/api/auth/*` to the application that serves sign-in and lists itself in that one's `trustedOrigins`. The session cookie is set host-only for the console's own host (`__Secure-`, no Domain), a server component there asks `get-session` with the request's cookies, and the visitor's address survives the hop between two Vercel projects. No secret and no database connection in the console.
- **A carried-over account with no password** signs in with an emailed code, and "forgot password" by code gives it its first password (a `credential` account row is made then).
- **The i18n plugin's five locales (de, el, en, es, fr)** answered the refusals of sign-in, the code plugin and the waitlist in the language a cookie named.

Left as it is, written down:

- **The origin check is skipped for a request that carries no cookie.** A POST from any origin without a session reaches the endpoint (a wrong code is answered as a wrong code, not as a bad origin). With a cookie, a foreign origin is refused (`INVALID_ORIGIN`). That is what the check is for; a production probe that sends no cookie proves nothing about `trustedOrigins`.
- **An invitation email is written in the inviter's language.** `sendInvitation` gets the request of whoever invites, and the waitlist entry keeps no language of its own. An application that wants the invited person's language has to ask for it when they join and keep it itself.
- **The i18n plugin translates the library's own error codes only.** A code an application throws from a hook (epafi's `ACCOUNT_CLOSED`, from `databaseHooks.session.create.before`) reaches the client in the words it was thrown with; the application's forms translate it by its code.
- **A token outlives the session it was asked from.** Revoking a session or changing the password leaves a token already issued good until it runs out. The JWT page says so now; five minutes was epafi's choice.

Not the library's, worth knowing for the next one:

- **In a Next.js layout, read `headers()` before reaching for the auth instance.** `getAuth().api.getSession({ headers: await headers() })` evaluates the instance first, and a lazy instance that reads its settings then makes `next build` fail while prerendering, before `headers()` has marked the layout as rendered per request.
- **A backend that makes its own row for a new account must expect several first requests at once.** A page fires its queries together; a plain insert made all but one fail. Insert-or-nothing, then read.

### notdocs (Hono API inside a Next.js app, Drizzle, organization subdomains, open sign-up, its own OAuth server)

Built and run locally on 1.8.0-rc.6; not cut over yet.

Confirmed, no change needed:

- **The Drizzle adapter beside an application's own tables, in another Postgres schema.** Sign-in's tables are Drizzle tables in `pgSchema("auth")` with snake_case columns, generated into the application's own migrations, and ran on PGlite in the tests and on Postgres 18 in a browser run: codes, passwords set by code, the `jwt` plugin's keys, the database rate limit table.
- **Open sign-up with the address proven first.** The code plugin without `disableSignUp`, and `emailAndPassword.disableSignUp: true`: an account starts with a code, a password is set afterwards with another code, and `/sign-up/email` makes nothing.
- **One session for a domain and all its subdomains.** `crossSubDomainCookies` with the root domain and `trustedOrigins: ["https://*.<root>"]`: the cookie carried to an organization's subdomain, a post from a subdomain with the cookie was taken, and one from another site or from the wrong scheme was refused.
- **An application's own account row made in `session.create.before`**, with a refusal there (`APIError`) ending the sign-in with no session and no cookie.
- **`createTurnstileWidget` and `getJwt`**, in their first application.

Still open:

- **The kept token does not follow a session that changed in another tab.** `getJwt` drops its token after the client's own requests; a sign-in as somebody else in another tab arrives only as a new session, and the token went on naming the previous person until it ran out. notdocs calls `forgetJwt()` when the session's user id changes. The client plugin could listen to the session itself.
- **GitHub sign-in with a GitHub App's credentials** (user tokens that run out after eight hours, with a refresh token) is configured and unit-tested against a stored token, and has not met GitHub: the application's client secret was not available.

Not the library's, worth knowing for the next one:

- **`localhost` cannot share a cookie with its subdomains**: browsers keep `Domain=localhost` to the one host. A wildcard name that resolves to 127.0.0.1 does (`lvh.me`), with two catches: Next.js blocks its dev resources on a host it was not told about (`allowedDevOrigins`), and plain HTTP on such a name is not a secure context (`crypto.randomUUID` is missing).
- **A widget inside a dialog.** A dialog mounts its content after the first effect of the component around it, so a ref read in a mount effect is still empty. The captcha page's React example keeps the element in state now.
- **Adding the package to a repository whose lockfile pins floating dist-tags** (`next@canary`, `typescript@next`) moves them: pin the specifiers to the locked versions for the install, then restore them in `package.json` and in the lockfile's `specifier:` lines.

### anasa (Next.js site, Expo app, a desktop app authed by license keys, its own MCP server, ten languages)

Fixed in the library:

- **Protecting an endpoint did not protect its older name.** The email code plugin still answers `/forget-password/email-otp`, the name `/email-otp/request-password-reset` had before. A captcha `endpoints` list written against the current names left the older one open, so it mailed password codes with no token. Every application moved so far had this gap. The captcha plugin now treats an older name as protected whenever its current name is (`olderEndpointNames`).

Held up, first use in production:

- **The application as the authorization server of its own MCP endpoint** (`mcp` + `cimd` + `jwt` with `/token` closed, `requireMcpAuth` in front of an `mcp-handler` server): discovery, registration, sign-in, consent, a token bound to the resource and `tools/list`, driven end to end against production. `resourceMetadata` replaced the wrapper Nami wrote around the protected resource document.
- **An emailed code as the only way an account is made**, a password set by `/email-otp/reset-password` only (which also creates the credential for an account that never had one), and a purchase webhook that makes the buyer's account first (`internalAdapter.createUser(user, { method: "admin" })`).
- **The same session for a browser and a phone**: `expo` + `bearer({ requireSignature: true })`, with the hosted challenge page in a web view.
- **`/list-devices` and `/revoke-session { id }`** as the whole of a "signed-in devices" list.
- **The library's translated refusals in ten languages**, with the locale read from the application's own cookie.

Still open:

- **Nothing public finds or makes an account by address from server code.** A webhook that provisions the buyer reaches into `(await auth.$context).internalAdapter` and has to know that `createUser` wants a provisioning source and that a concurrent delivery can lose the insert.
- **The memory adapter wants a list per table before the first query** (`Model user not found`), and a `Proxy` that makes them on demand fails in its transactions (`structuredClone`). An application's tests have to build the store from `getAuthTables(auth.options)`. It could make a missing table itself.
- **The `database` option's type cannot be named from application code under a type-aware linter**: it reaches optional drivers (`bun:sqlite`) that are not installed, so the linter sees an error type where `tsc` with `skipLibCheck` sees none.
- **GitHub as a connection only** (`disableImplicitSignUp`, `allowDifferentEmails`, a token read back with `getAccessToken({ accountId, userId })`) is configured and has not met GitHub.

Not the library's, worth knowing for the next one:

- **A site whose Content-Security-Policy came from Clerk's middleware loses it with Clerk.** The nonce has to be written onto the request's headers before any other middleware builds its response (next-intl forwards the request headers it is handed), and `/api/auth/captcha/challenge` must stay outside the site's policy.
- **`react-native-webview` 14.0.1 types `WebView<P = undefined>`**, which turns its props into `never`: write `WebView<object>`.
- **The real Turnstile widget and Vercel BotID both refuse an automated browser**, so a production proof drives sign-in over HTTP with a planted code and leaves one human sign-in to the owner.

### pressdb (Next.js, a large static public tier beside a gated application, route handlers called by `fetch`, Drizzle beside the library's own tables)

Fixed in the docs:

- **The Clerk guide did not ask who may sign up.** A Clerk instance can restrict sign-up; an emailed code makes an account for any address. The assessment now has that question, and the cutover table has its row.
- **One redirecting check cannot replace `auth.protect()`.** A page redirects, a route handler has to answer 401: a redirected `fetch` gets the sign-in page with a 200. The Clerk guide and the Next.js page say so now, with the handler's form.
- **A lazily created instance is created at build time by a gated page that asks for the session before it reads the request.** `signIn.auth().api.getSession({ headers: await headers() })` evaluates the instance first, so `next build` prerendered the page and failed on the missing secret. Reading the headers first fixes it; the Next.js page has the note.

Held up, first use in production:

- **`sessionHint()` on a site of about twelve thousand static pages.** The shared navigation mounts the session hook only where the hint cookie is. An anonymous page made no request to `/api/auth`; a code sign-in set both cookies and sign-out removed the hint.
- **An account page made of the library's endpoints alone**: name, a new address proved by a code (`changeEmail` on the code plugin), a password set by a code, `/list-devices` with `/revoke-session { id }`, and `deleteUser`.
- **The library's tables in a schema of their own beside an application on Drizzle 1.0 rc**, written by the CLI's `generate --output` and shipped as one of the application's own hand-applied migrations. The application's schema checker does not see them and reports no drift.
- **Seven Clerk accounts carried under their ids with one `INSERT`** (Path B), name empty, address verified. Twelve owned rows kept their owner.

Not the library's, worth knowing for the next one:

- **Look at what the last deployment uploaded before deploying from a clean tree.** This project's earlier CLI deploys carried the checkout's env files with the source, and two settings lived only there. A deploy from a clean worktree drops them silently. Compare the names in those files with the host's environment first.
- **A host firewall that challenges bots answers `curl` with 429 and lets an automated browser through**, the reverse of the captcha. The production proof ran as `fetch` calls inside a browser page.

### funddaddy (Next.js, an application `users` table that every member write references, profile claims decided by a verified address, a provider webhook that had never run)

Fixed in the docs:

- **The Clerk guide did not ask about second addresses, profile images, or where people land.** Clerk lets an account hold several verified addresses and serves its images itself; its after-sign-in address can live in environment variables. The assessment has the three questions now, and the cutover table the two rows.
- **The session hint page showed only the component form.** A header that reads `isSignedIn` from a hook in several places needs a provider, and the obvious one (wrap the children in the session reader when the hint is there) remounts the page after hydration. The page has the provider with the reader as a sibling.

Held up, first use in production:

- **`databaseHooks.user.create.after` and `update.after` in place of a provider webhook.** The application's `users` row is written in process when an account is made, renamed, or moves to a new address by code (`changeEmail` on the code plugin fires the update hook). The webhook it replaced was asynchronous, needed its own ordering table, and had no secret in production.
- **`deleteUser.beforeDelete` as where the application's side of a deletion runs**: its claims released, its published page withdrawn and its row removed in one transaction of the application's own, then the account. Driven in production through `/delete-user`.
- **`listUserAccounts` and `listSessions` as the sign-in part of a data export**: ways in and signed-in devices, with no hash and no token to strip.
- **The callbacks handed to the configuration loaded on demand** (`await import()` inside the hook), so the configuration module stays importable by the schema generator and by tests that have no application database.

Still open:

- **The application's side of a deletion and the account's deletion are two commits.** `beforeDelete` runs first and the library deletes afterwards on its own connection. If the second fails, the person keeps a sign-in whose application rows are gone. An application whose rows and the library's tables share a database has no way to put both in one transaction.
- **One address per account.** An application that checked a claim against any of a person's verified addresses can only check the one. Nothing in the library holds a second, verified address without making it the sign-in address.
- **Nothing sets `image` without a provider.** An application that offered "use my account photo" has no source left unless it builds an upload.

Not the library's, worth knowing for the next one:

- **A host can ignore the lockfile and say so only in the build log.** Vercel chose pnpm 10 "based on project creation date", could not read the two-document lockfile pnpm 12 writes, and installed from the ranges in `package.json`. Production ran an older framework build than the one tested. Read the install lines of the build log after the first deploy.
- **Compare everything the last deployment uploaded with what git tracks**, not only its top level: a cron route that imports a script at run time would lose it silently if the script were untracked.
- **A webhook that never had its secret is a deletion path that never ran.** The account-deletion logic hung off it, so the cutover was its first execution anywhere: test it against a claimed record before production.

### polarisai (Next.js with `cacheComponents`, workspaces with five application roles and a seat cap, an application membership table that authorization reads, English and Greek; ported on a branch, not cut over)

Fixed in the docs:

- **The organization page did not say that a failed invitation email is swallowed.** It has the warning now (see the first open item).

Held up, locally (unit tests, a local Postgres, a browser against a development and a production build):

- **The organization plugin with the application's own role names.** `ac` and `roles` take five roles as they are, `creatorRole: 'admin'` makes the application's admin the one that cannot be demoted, and an invitation carries the role the person joins with. No mapping between two vocabularies.
- **`organizationHooks` in place of a provider's organization webhooks**, writing the application's organization and membership rows in process.
- **`allowUserToCreateOrganization: false` with `api.createOrganization({ body: { userId } })` from an operator script**: nobody makes a workspace from the browser, and the system still can.
- **`databaseHooks.session.create.before` to start a session in a workspace** (`activeOrganizationId`), for an application with no workspace switcher.
- **`requireEmailVerificationOnInvitation` with the code plugin**: the code that signs the invited person in is the proof the address is theirs, and another account opening the link is refused.
- **The carry-over as SQL in the application's migration**: accounts, workspaces and members made from the application's own rows under the ids they had, so no script runs against production.
- **Turnstile under a strict content security policy**: `script-src` and `frame-src` for `https://challenges.cloudflare.com` are enough.

Still open:

- **A send that throws is logged and the request answers success.** `runInBackgroundOrAwait` awaits the send when there is no background handler, catches whatever it throws, and logs "Failed to run background task". For a code that is defensible (the answer does not depend on the address). For an invitation it is not: an authenticated admin is told "sent", a pending row holds a seat, and nobody received anything. The library gives the application no way to learn of it: `sendInvitationEmail` gets no context to withdraw the row with, and the caller of `createInvitation` gets the invitation back either way. The application here works around it: the callback leaves the invitation's id in a module-level set, and the route that called `createInvitation` looks for it, cancels the invitation through the adapter and answers an error. Wanted: the invitation routes fail (and store nothing) when the send throws and there is no background handler, or an `onSendError` the application can act in. Applies to every application already moved: a mail outage shows in the server log only.
- **A new workspace's first member is announced before the workspace.** `afterAddMember` fires before `afterCreateOrganization`. An application whose membership row references its organization row gets a foreign-key failure unless the membership handler writes the organization first, so the member event has to carry the whole organization. Either order would do if it were documented; organization first is the one a relational application expects.
- **A hook that throws after the library's write leaves the two sides apart.** `afterAddMember`, `afterCreateOrganization` and the rest run after the library has committed. When the application's write fails, sign-in holds a member the application does not. Same shape as the deletion item under funddaddy.
- **`listInvitations` answers as the caller, silently.** It drops invitations to the creator role for anybody without that role. A count taken through it (a seat cap) undercounts for a role that may invite but is not the creator role. The page says who may call it, not that the result differs by caller.
- **`adapter.findMany` stops at 100 rows unless told otherwise** (`advanced.database.defaultFindManyLimit`), and an invitation that ran out keeps the status `pending`. Anything that reads "all pending invitations" and filters the expiry itself is wrong past 100 rows; `adapter.count` with the expiry in the `where` is the way. Worth a line where the adapter is documented, and a status (or a sweep) for invitations that ran out.
- **`deleteUser` lets the only holder of the creator role go.** The role cannot be demoted or removed through the organization routes, but deleting the account removes the membership and leaves the organization with nobody who can manage it. Deleting an account also deletes the pending invitations it sent (the inviter column cascades), which invited people find out by a dead link.
- **Anybody signed in can set their `image` to any address** through `update-user`. An application that renders it through an image optimizer with an allow-list (`next/image`) shows a broken picture for a host it does not name (and an error in development). The application here stopped copying it; the library could offer a validator for the field.

Not the library's, worth knowing for the next one:

- **Check that the production domain resolves before anything else.** This one did not (registered, not delegated), so production was reachable only on the host's own address behind its login, and the old provider's production sign-in could not have worked either. The port stopped at a local branch: no schema change, no settings, no deploy.
- **`cacheComponents` has no `export const dynamic`**: whatever reads the session sits inside `<Suspense>`, the sign-in form included, and a server action does the joining on an invitation page.
- **`compiler.removeConsole` strips the development fallback that prints a code.** Write it to the stream.
- **A script documented as run inside the container needs the container to hold it.** The image here is the framework's standalone output: no package manager, no scripts. The operator script runs from a checkout.
- **A script that imports the sign-in configuration under plain Node loads everything the configuration imports.** A mail module that pulled in a framework-only package at the top broke the operator script before it did anything; it had passed before the import was added and was not run again until the last pass. Run the scripts after the last change, not after the one that wrote them.
- **A formatter run on a file that was never formatted rewrites it.** Format only what the change wrote.

### domatio (Next.js with next-intl and `localePrefix: as-needed`, an application `users` table keyed by the account id, settings that lived in the provider's metadata, deletion by request and administrator, 108 seeded rows that were never accounts)

Fixed in the docs:

- **The Clerk guide did not ask what lives in the provider's user metadata.** This application kept notification preferences there, read by code that sends mail. The assessment has the question now.

Held up, in production:

- **The session hint on a marketing site.** The navigation bar is a client component on every public page; with the hint-gated provider an anonymous page view makes no sign-in request at all.
- **`internalAdapter.deleteUser` as an administrator's deletion**, for an application where nobody deletes their own account: it removes the account, its sessions and its password in one transaction, and a second call for an account already gone is not an error.
- **A carry-over that is choosy.** Only rows the old provider knew (its id shape) became accounts; seeded demonstration rows and deactivated ones did not. The filter is one `where` in the migration.
- **`drizzle-kit migrate` with the library's tables in a hand-written part of the same migration**, against a journal whose older row no longer matches its file's hash: it applied the new migration and nothing else.

Still open:

- **A person's name lives in two places.** The library's `name` is one string the application here does not edit; its own row has first and last name. The account's `name` is carried over once and then goes stale. Either the application keeps writing it back with `updateUser`, or the docs should say the field can be left alone.

Not the library's, worth knowing for the next one:

- **A worktree inside the checkout resolves a removed package from the parent's `node_modules`.** The type-check passed with the old provider's imports still in place. Grep for the package, and build from a copy outside the tree before believing it is gone.
- **Importing a navigation helper into the sign-in configuration, or into the module the services import for an error class, breaks unit tests that have nothing to do with sign-in.** The framework's navigation does not load outside it. Keep the configuration's imports plain, and load the helper where the redirect happens.
- **Test files outside the type-checker's project need relative imports** for a type-aware linter to see their types; a path alias resolves to nothing there and every value is untyped.
- **A development server can 404 pages that the production build serves.** The framework's canary had turned on stricter route matching that this application's parallel route trips in development only. Verify against a production build.
- **Check what a deploy uploads, not only what git tracks.** The ignore file for deploys kept the env files out and nothing else; a credentials scratch file had been going up with the source.
- **Sign-in must not borrow the application's fallback address.** The application defaulted its site address to a domain it is not served from; the sign-in configuration reads the setting itself and refuses to start without it in production.

### iqrealty (Next.js with localized path segments, no application `users` table at all, a platform role that lived in the provider's public metadata, memberships in the application's own tables keyed by the provider's ids, 48 route handlers calling the provider's `auth()`)

Fixed in the docs:

- **The Clerk guide did not say where a role kept in public metadata goes.** It names the additional field with `input: false` now.
- **The session hint page did not warn about deciding "signed out" from the hint on a gated page.** A proxy that validates the session and bounces signed-in visitors from the sign-in page, plus a dashboard that redirects when the hint is missing, loops for a browser that has the session cookie without the hint. The page has the warning now; the application here reads the session directly inside the dashboard.

Held up, in production:

- **An additional field as the application's role.** `user.additionalFields.platformRole` with `input: false` and a default: it arrives on `session.user`, so the role costs no second lookup and a change shows on the person's next request; signing up, `update-user` and the code sign-in that creates an account all ignore it in the body (tested). The application writes it with `adapter.update`.
- **The library's tables as the only record of a person.** The application has no `users` table; its admin list, staff list and "who do I mail" lookups go through `adapter.findMany` / `findOne` / `count` on the `user` model, which also makes them testable on the memory adapter.
- **`inferAdditionalFields<typeof auth>()` on the client**, so pages read `session.user.platformRole` typed.
- **A session read that costs nothing for a request with no cookie.** The application's session helper returns "nobody" without instantiating sign-in when no session cookie is present, which is what scheduled routes and anonymous page views send.

Still open:

- **There is no directory API without the admin plugin.** Listing accounts, finding one by id and counting by a field are done through `$context.adapter`, which is documented as the plugin author's surface. An application that only needs "list my users" has to choose between the admin plugin (roles, bans and impersonation it did not ask for) and the adapter. A small read-only surface on `auth.api`, or a documented blessing of the adapter for this, would settle it.

Not the library's, worth knowing for the next one:

- **The address sign-in is served from is not always the address the pages advertise.** A staging host that points its canonical links at the real domain on purpose must not lend that setting to sign-in. Give sign-in its own (`ENTRO_AUTH_URL`) and fall back to the other.
- **Carrying accounts over needs the provider's API when the application kept no table of them**, and then the addresses must not land in a committed migration. Two rows went in by hand at the cutover, rehearsed locally with made-up people; the changelog records counts.
- **A mechanical swap of 48 handlers is a script that throws on the file it cannot finish**, then a grep to zero. The four tests that mocked the provider's user API needed hands.
- **The mail provider used here does not take a subdomain as a sending domain.** A project on a staging host sends from the apex, and the apex has to be set up for mail first.
- **A deploy uploaded the env files although git ignored them.** Without a deploy ignore file the CLI sent `.env` and `.env.production` with the source. Compare what went up with what is tracked on every project.
- **Check what the scheduled routes answer before and after.** Here both answered 401 before (no secret configured in production, so the jobs had never run) and 401 after: the same, and worth telling the owner.

### property-os (Next.js, no i18n framework but sign-in pages in nine languages chosen by a query parameter, two databases, a role with no screen to give it, hand-written versioned migrations; ported on a branch, not cut over)

Held up, on a production build against a local database:

- **Nine languages from one callback.** The application has no i18n framework; its sign-in pages take the language from `?locale=`. The form sends it in a request header, `i18n({ detection: ['callback'], getLocale })` reads the header and falls back to `Accept-Language`, and the mail callback reads the same header from the `request` it is handed. A browser whose `Accept-Language` is English got the form, the wrong-code refusal and the wrong-password refusal in Greek and French.
- **A role that only an operator gives.** `user.additionalFields.role` with `input: false` and no default: signing up, the code sign-in that makes the account and `update-user` all refuse or ignore it (`FIELD_NOT_ALLOWED` from `update-user`), and a role changed in the database shows on the session already open at its next request, with no session to end.
- **The library's tables in the second of two databases.** They went into the analytics database in a schema of their own, as one of the application's own versioned migrations, written to be safe to run twice because the application's migration runner expects that of every file. Applied to an empty schema, over existing rows, and again.
- **A proxy that asks sign-in only when the request carries a session cookie.** Anonymous pages made no request to `/api/auth`, and the cookie test matches the prefixed name a secure origin uses.

Still open:

- **The i18n client plugin carries types only.** The page knows the language and the server has to be told on every request. Here that is a header the application invented and a callback that reads it, and the mail callback works the language out a second time because it is handed the request, not what the plugin resolved. A client plugin that sends the locale, and the resolved locale on what mail callbacks receive, would make it one setting.

Not exercised:

- **A literal-list field type for the role.** The role is a `string` field checked by the application's own schema and by a `CHECK` constraint its migration adds. Whether a field typed as a list of literals would have generated the constraint was not tried.
- **Mail.** The local build had no mail settings, so a production-mode request for a code logged "Failed to run background task" and answered success, as on every other site. The nine emails are covered by tests on the memory store only.

Not the library's, worth knowing for the next one:

- **A project whose production domain does not resolve is ported, not cut over.** The only domain on the hosting project and on the provider's production instance was not delegated, and the rename the repository had been through was not deployed. Check the domain before planning a cutover.
- **`generate --if-not-exists` already writes statements that can be run again.** This port added `IF NOT EXISTS` by hand before finding the flag; the application's instructions name it now.
- **`callback` alone leaves the refusals made before an endpoint in the default language** (the rate limit, the origin check), as the i18n page says. `header` goes after it here.
- **A dead-code tool reports the CLI's config as an unused file** (nothing imports `auth.cli.ts`). List it as an entry point.
- **The numbers the pages quote belong in a module both sides import.** How long a code lasts and the shortest password were written once in the server's configuration and once for the browser. A small module with no server imports holds them now.
- **A gate read through a pipe reports the pipe.** `check | tail; echo $?` printed 0 while the format step had failed and the tests after it had not run. Read each step's own exit code, and compare with the main branch: here the format step fails there too, on three files the port did not touch.
- **Formatting the whole repository rewrites files the project left unformatted.** Format the paths the change touched.
- **The last deployment had uploaded `.env.production`.** The third project in a row; the branch adds the deploy ignore file, and the first deploy from it needs the hosting project's variable names compared with what that file used to supply.

### entromail (a TanStack Start dashboard on Cloudflare Workers in SPA mode, a Go API that keeps its own sessions and its own users, a self-hosted build with no Worker at all, five languages; the provider's token was exchanged at the API)

Held up, in production:

- **The library as the issuer for a backend in another language.** The `jwt` plugin signs an RS256 token with `issuer`, `audience`, a one-minute `expirationTime` and a `definePayload` that adds the address, `email_verified` and the session id; the Go API reads the key set at `/jwks`, checks issuer and audience, and opens its own session for it. No shared database and no shared secret for sign-in itself.
- **Kysely with postgres.js in a Worker.** One client per request through `perRequest` from the Cloudflare package (`max: 1`, `prepare: false`), against a pooled endpoint with TLS: the key set, a session read and three overlapping requests for a code all answered from the deployed Worker. The CapyDB adapter is not the only way that works there.
- **A server route in an application that renders nothing on the server.** The dashboard is a client application (the root route has `ssr: false`, the build prerenders a shell); `authHandlers` on `/api/auth/$` is the one thing its Worker does, and a build without the feature answers 404 from the same route.
- **Database hooks as the source of events for another service.** `databaseHooks.session.delete.after`, `databaseHooks.user.delete.after` and `emailAndPassword.onPasswordReset` (the emailed-code reset calls it too) with `revokeSessionsOnPasswordReset` cover "a session ended", "the account is gone" and "the password changed"; a sign-out with no session answers 200 and fires nothing.
- **A config that reads `import.meta.env` under the CLI.** `generate --if-not-exists` loaded a configuration that imports modules written for Vite.

Fixed since:

- **Nothing told another service that a session ended.** The `accountEvents` plugin posts `session.ended` and `user.deleted` as Standard Webhooks, from the plugin's own database hooks, so they sit beside the application's. A password change has no event of its own: no single hook sees the user and the password write together (a single update, a bulk update whose after-hook gets no row, and a create), so the docs point at `revokeSessionsOnPasswordReset`, which ends the sessions and sends one event each. The application still runs its own copy; it moves when it takes an rc that has the plugin.

Still open:

- **The Cloudflare guide does not say how the settings reach the Worker.** With the current Vite plugin and `cf` configuration a secret has to be declared in the Worker's configuration (`env: { NAME: bindings.secret() }`) to arrive on `process.env`, in development as well; an undeclared one in `.env.local` is silently absent, and a deploy fails while a declared one has no value.
- **`hooks` that fail cannot say so without failing the request.** A delivery that fails after a sign-out or a password change is logged by the application and swallowed, because throwing would tell the person their sign-out did not happen. A documented "after the response" queue with retries would be the honest place for it.

Not the library's, worth knowing for the next one:

- **Deploy the issuer before the verifier.** The Worker serves the key set, so it went first and was proven alone (key set, a planted code, the token's claims) while the API still trusted the old provider; people already signed in at the API kept working throughout. The API followed, and its own deploy script would have put the previous image back.
- **A token without a name must not overwrite one.** The API used to fill a missing name with the start of the address and write it over the person's own on every sign-in. Whoever keeps the profile is the one to keep the name.
- **Between two sign-outs something has to wait.** Ending the sign-in session first makes the API refuse the sign-out it no longer has a session for; ending the API's first makes the bridge open a new one. The API's goes first and the bridge is told a sign-out is under way.
- **Read the provider's sign-up mode before choosing the new flow.** It took public sign-ups, so a code that makes the account opened nothing new.
- **Check that the pipeline runs at all.** Every run had been failing at its start for weeks on a spending limit, so a push deployed nothing and the Linux-only suite could not run; both deploys were made by hand with the project's own scripts.
- **Setting a secret deploys.** It makes a new version of the live Worker and routes traffic to it; harmless here, and the version to go back to afterwards is that one, not the one before.
- **A subprocessor list changes when the provider holds nothing, not when the code stops calling it.** The provider's row stays on the public page until its application is deleted; that is on the owner's list.

### idominikos.com (a static Next.js site whose only signed-in person is its owner, GitHub the only way in, no database at all; ported on a branch, not deployed)

Held up, on a production build and in tests with GitHub stood in:

- **Stateless mode as the whole design.** With no `database` the session and the provider account live in encrypted cookies; an instance built fresh from the same settings reads who is signed in from the cookies alone, cookies signed with another secret are nobody, and signing out clears them. Nothing is constructed or dialled at import.
- **`customSession` with `getAccountCookie`** hands the provider's own id for the account (`accountId`) out with the session, checked against the session's user, so an account cookie from another sign-in proves nothing.
- **`baseURL` as `{ allowedHosts, fallback }`** keeps the callback at the site's own address whatever host a request names.

Fixed since:

- **`listUserAccounts` was empty on an instance that did not make the sign-in.** Without a database it now adds the account from the signed cookie, under the rule the token endpoints apply to it and without its tokens. With a database the rows stay the only record. `unlinkAccount` has nothing to remove in that mode and answers `ACCOUNT_NOT_FOUND`; the sessions page says so.

Still open:

- **No documented way to carry a provider's stable id on the user.** `mapProfileToUser` may not write a field marked `input: false` (right: a provider must not set server-owned fields), and a field that takes input can be rewritten through `/update-user`. The id that is safe to trust is the account's `accountId`; the OAuth and users pages should say so, because the upstream habit of `mapProfileToUser` plus an additional field is what an application moving here brings with it, and it fails silently (the field is just absent).

Not the library's, worth knowing for the next one:

- **Look at the repository's history before designing.** The admin area had run on the upstream library before the hosted provider; that commit was most of the port.
- **A site that is deployed by hand may have commits waiting.** Three dependency bumps sat on the main branch, not yet deployed, so deploying the port would have shipped them too; it stays on its branch until the owner says.
- **The provider's keys were never in production**, so the admin area answered 500 there. The port answers with which settings are missing.

## Found by the third dogfood (Entrolytics, 2026-11-27)

Entrolytics has a dashboard on one host and an API on another. The dashboard serves sign-in; the API is sent a token from the `jwt` plugin and checks it in process against the same database. Its own accounts live in its own table and are attached to an identity as the session is made. On `1.8.0-rc.4`:

- **`verifyJWT` answers "not valid" when it cannot read the keys.** The key read sits inside the function's `try`, so a database that is away returns `null`, the same answer as a forged token. A resource server that trusts it signs everybody out on a database fault where it should fail. Entrolytics checks the token itself with `jose` against the `jwks` rows for this reason. To lift: let a failed key read throw, and keep `null` for a token that was read and refused.
- **A refused token says nothing above debug level, and the issuer is `baseURL` to the character.** Two processes given the address with and without a trailing slash refuse every token of each other, and the only trace is a debug line. To lift: say in the `jwt` docs that issuer and audience are `baseURL` verbatim, and log an issuer or audience mismatch at warn.
- **The instance's type cannot be written down.** A package that exports `entroAuth(...)` with `declaration: true` fails under TypeScript 7 with TS2883 (the inferred type names `zod` internals from this package's dependencies). Entrolytics exports a small interface of its own and keeps the instance private. To lift: export a nameable type for an instance, or say so where the monorepo set-up is described.
- **"A code first, a password later" is a supported shape that the docs do not show.** `emailOTP` with `emailAndPassword: { enabled: true, disableSignUp: true }` gives it: an account starts by proving its address, and `/email-otp/reset-password` gives a password to an identity that has none. It works, and a password a stranger asked for under someone's address is revoked when the owner proves it (`revokeUnprovenAccountAccess`), but neither is written down.
- **Refusing a session from `databaseHooks.session.create.before` works and is not documented.** Throwing an `APIError` there answers the sign-in with that error and makes no session; Entrolytics uses it for a banned account and for an address another identity's account is under.

## Found by adding passkeys to Nami (2026-11-26)

Nami got passkeys on the web and the phone on `1.8.0-rc.3` (sign in, manage, and sign up with one in place of a password). What it had to build for want of it here:

- **No passkey client for a native app.** Fixed 2026-11-26: `passkeyClient({ ceremony })` takes the app's own sheet (`create` and `get`), so the client's actions work without `navigator.credentials`; `passkeyCeremonyEnded` is how the sheet says it was closed. The docs showed `passkeyClient()` beside the Expo client as if it ran natively; that section is rewritten. Run against the server with a software authenticator, beside the real Expo client (`packages/expo/test/passkey-ceremony.test.ts`): the challenge cookie goes through its store, signed in and signed out. Not on a device, and Nami still uses its own calls.
- **The options carried no `hints`.** Fixed 2026-11-26: `registration.hints` and `authentication.hints` on the plugin, and `hints` on `addPasskey` and `signIn.passkey` for one call. `preferredAuthenticatorType` of the options generator was not used: it also sets `authenticatorAttachment`, which restricts where a hint only orders.
- **The Iris sign-up handlers have no passkey in place of a password.** Nami's order: the emailed code proves the address (a passkey carries none), then the session it opens adds the passkey, and no password is set. The handler has to leave a step for making the passkey from a button, since a browser may refuse to open the sheet that long after the click.
- **A sheet the person closed came back as a failure, under three codes.** Fixed 2026-11-26: the client tags the error where the ceremony threw (`reason`: `"cancelled"` or `"already-registered"`) and `getPasskeyCeremonyEnd(error)` reads it. The codes are unchanged, so `signIn.passkey` still codes a browser without WebAuthn or a lost request as `AUTH_CANCELLED`; those carry no reason.
- **Removing a passkey asked for no fresh session; adding one does.** Fixed 2026-11-26: `/passkey/delete-passkey` answers 403 `SESSION_NOT_FRESH` from a stale session (off where `session.freshAge` is 0). The Iris block already asks "is it you?" for it. An account without a password answers with the emailed code only where the app has `emailOTP` and sets `emailCode`; BizAtlas has no mail sender, so a provider-only account there signs in again before it can remove a passkey. Nami can drop its own before-hook for it when it moves to this release.
- **Naming an Android app took two encodings of one certificate.** Fixed 2026-11-26: `androidPasskeyOrigin` gives the `android:apk-key-hash:` origin and `androidAssetLinks` the statement for `assetlinks.json`, both from the fingerprint as Play Console prints it. Checked against the encoding Android documents, not against a device.

Not a fault: `/two-factor/passkey-options` and `/two-factor/verify-passkey` are registered whatever `secondFactor` says, and refuse when it is off.

## Found by moving the dogfoods to 1.8.0-rc.2 (2026-11-26)

Both moved without a schema change: BizAtlas from beta.11, Nami from beta.12.

- **An account with two-factor on cannot add a provider unless the app offers linking.** The refusal of an unlinked provider (`PROVIDER_NOT_LINKED`) leaves `linkSocial` as the only way, and Nami had `/link-social` in `disabledPaths` (opened and given a screen on both apps the same day; BizAtlas got providers and the Iris connections section). The upgrade guide says so, and since 2026-11-26 a warning at start-up does too, when a social provider is configured, provider sign-ins are held to the second step and `/link-social` is in `disabledPaths`. It does not look at providers that plugins add (generic OAuth, SSO).
- **A native app could not tell that refusal from any other.** Fixed 2026-11-26: the Expo client read the held-back mark and the cookie from the address the browser returned to, and dropped `error`. `signIn.social` and `linkSocial` now resolve with `error` and `errorDescription` in their data. It needs an `errorCallbackURL` of the app's own, under `callbackURL`: Android resolves the browser session only for an address that starts with it. Nami's phone does not read it yet.
- **The Iris handlers named no address for a refused provider return.** Fixed 2026-11-26: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`. Released in `1.8.0-rc.3`; BizAtlas dropped its own `onProvider` and `onConnect` for it.
- **The Iris `AccountSecurity` block could not answer `SESSION_NOT_FRESH`.** Fixed 2026-11-26, in three places: the block asks "is it you?" in a dialog and makes the change again (Iris UI `17584ea`, live on its site); `loadAccountSecurity` answers `identityWays` and `accountSecurityHandlers` answers `onConfirmIdentity`; and a passkey used from a signed-in session of an account with two-factor on now renews the session, which it did not. An account with no password and no two-factor (made through a provider, or with a passkey) had no way to answer; since 2026-11-26 `emailCode` in the options offers a code sent to its address (`emailOtp.renewSession`), in the handlers here and in the block (Iris UI branch `feat/identity-email-code`, merged to its local `main`, not pushed). Still open: and which second steps an account set up is not told to a signed-in client, so the block offers the ones the app offers.
- **The seam tests sometimes end with a stray error.** About one full run in four reports an unhandled `AbortError: The animation was canceled`, from Motion on happy-dom while a test's page is cleared. No test fails, and it happens without the newest tests too. Open: clear the page after its animations have settled, or have the environment swallow that one rejection.
- **Upstream tests written for the standalone approval endpoints fail when taken alone.** Not a fault here, a note for the next sync: `next` carries the adapted forms.
- **The release.** npm asks for an approval on every publish and every `dist-tag add`; `scripts/entro-publish.mjs` publishes directly with a token that is let past the second factor, and stages for one approval otherwise. The direct path ran for `1.8.0-rc.3`: 21 packages, no approval.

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
- **Tables could only land in `public`.** Fixed by the upstream sync of 2026-11-26: `drizzleAdapter(db, { provider: "pg", schemaName: "auth" })` makes `generate` write `pgSchema("auth")` and `authSchema.table(...)` (`packages/drizzle-adapter/src/generate-drizzle-schema.ts`, with tests). BizAtlas still keeps its tables in `public`; not moved.
- **Round trips are unmeasured from Cloudflare.** A connection per request costs about seven before the first query (0.8 to 1.7 s from a laptop at 90 ms; about 5 s per mutating request there). Close: count them per endpoint and measure one deployed app, with and without Hyperdrive.
- **The auth chunk of a Worker is 2.3 MB (512 KB compressed)**, with `/minimal`. Close: look at what it holds.
- **The built-in locales translated the 35 core codes only.** Fixed in `1.8.0-beta.15`: the packs cover every plugin code (237 messages), two-factor and passkey among them. BizAtlas can drop its own Greek for them (`app/web/src/server/auth-messages.ts`); not done.
- **`set-auth-jwt` is still signed on every `/get-session`** unless turned off. Documented now; changing the default would drift from upstream.

### Iris UI (its own repository)

- **In Iris UI and live on its site (2026-11-25):** `SignupForm` takes `productUpdatesChoice` and `terms` to leave those parts out, and `email` to start with an invited address; `SignIn` and `SignupForm` take `labels.showPassword` / `labels.hidePassword`; `SignIn` takes `resume` and opens on its second step for a sign-in that came back held; a `Waitlist` block joins the waitlist. Seam tests in `packages/iris/seam` render each against a real server.
- **Default labels are sample copy from the owner's other products**, on purpose (Iris UI `docs/demo-world.md`): "Sign in to CapyDB", "CapyDB member", another product's name in the SignupForm region label, "Remembered for 30 days". An app that overrides only some labels ships the rest, and Entro Auth sessions last 7 days by default, not 30. Open question for the design system: neutral words when a block runs real handlers, or a note in each block's docs to replace them all.
- **`shadcn add` stops at an overwrite prompt** when a block shares a file with what is installed; `--yes` does not answer it, and without a terminal the command ends there (`yes n |` gets past it).
- **To confirm by hand:** with the fields filled by browser automation, the first click on "Create account" submitted nothing and the second did. Possibly a layout shift on blur.

### Not exercised

Passkeys were run on 2026-11-25 in the BizAtlas Worker, in a headless Chrome with a virtual authenticator: registration, sign-in with the passkey alone, two-factor turned on with it, and the second step after a password. Nothing was deployed, so the gate, the Cloudflare address header in production and the round trips from the edge are untested there. Single sign-on, emailed codes and password reset are not configured in BizAtlas (no mail sender).

## Found by the second dogfood (Nami, 2026-11-25)

Nami (Next.js and Expo, raw postgres-js, an MCP server) was rebuilt on Entro Auth on a branch: the Kysely adapter in a Postgres schema of its own, emailed codes, Google and Apple, two-factor with an authenticator app, the Expo client, and the MCP authorization server. Nami works around each one in its own configuration, on the beta it was built against; what the fork has fixed since is listed first.

### Fixed since

- **An unverified sign-up kept its password after someone else verified the address.** A second sign-up for an unverified address that gives a different password now removes the pending one, and is sent its own verification (`sign-up.ts`).
- **Two-factor gated only password sign-in.** Every sign-in path is held to the second step by default (`enforceOn: "credentials"` is the earlier scope), and a held-back redirect is marked with `twoFactorRedirect=true`.
- **A held-back callback gave the page nothing to go on.** A redirecting sign-in that is held back carries `twoFactorRedirect=true` and `twoFactorMethods` on its address; the Expo client's `signIn.social` reports both, and the Iris handlers read them with `secondFactorFromRedirect` and offer the second step for every way in. The Iris UI `SignIn` block takes that as `resume` and opens on its second step.
- **Codes checked for a live session were not counted.** Wrong ones now count toward the account lockout, and a right one renews the session, which is fresh (`verify-two-factor.ts`).
- **Endpoints that took any live session, however old.** A fresh session is now required by `/link-social`, by enabling, disabling, reading the TOTP URI and generating backup codes when `allowPasswordless` leaves no password to ask for, and by a change of address the current address does not confirm (`/change-email` without `sendChangeEmailConfirmation`, `/email-otp/request-email-change` without `verifyCurrentEmail`). `/unlink-account` already required one; this list was wrong to name it. The session revocations are left to the session-list item below.
- **`/delete-user` answered 400 `SESSION_EXPIRED` for a session that is not fresh.** It now answers 403 `SESSION_NOT_FRESH`, as every other endpoint does.
- **An account screen could not list devices without re-authenticating, or revoke one without its token.** `/list-devices` lists the sessions by id with no token, for any live session, and `/revoke-session` takes an id. Revocation stays open to any live session on purpose: it only removes access, and a fresh-session rule would stop an owner evicting a thief.
- **The origin check is off under `NODE_ENV=test`.** Kept (the suite and upstream rely on it) and documented in `reference/security.mdx`: set `advanced.disableOriginCheck: false` to test `trustedOrigins`.
- **The Expo client had no helper for a bearer token.** `authClient.getBearerToken()` returns the signed session token for an `Authorization` header; the Expo guide shows it, and the bearer plugin's docs now say what `set-auth-token` carries and what `requireSignature` needs.
- **Apple's client secret had to be signed and re-signed by the application.** The provider takes `signingKey: { teamId, keyId, privateKey }` and signs the secret itself, renewing it before it ends.
- **The i18n cookie strategy matched only an exact locale key.** Every strategy now matches a tag, then its language (`el-GR` → `el`), and a dictionary keyed by a full tag is reachable from the header.
- **`generate` printed a bare `ECONNREFUSED` when it could not reach the database.** It now says the database could not be reached, why the command needs it, and exits with 1.
- **The MCP protected resource document had no option for `resource_name` or `resource_documentation`.** `mcp({ resourceMetadata })` takes the describing fields.
- **The Iris account blocks broke on a session that was no longer fresh.** The sessions section reads `/list-devices` and revokes by id (no tokens on the page, any live session), and the handlers call `onSessionNotFresh` when the server asks for a recent sign-in. BizAtlas has to pass that option and move to this release.
- **The Kysely adapter could not share a client that returns timestamps as strings.** `database: { …, datesAsStrings: true }` sends ISO strings and reads strings back as dates. Proved against a stand-in client behind the real PostgreSQL compiler; Nami dropping its second client is the real check.
- **Locale packs held core codes only.** All 23 now translate the two-factor and email OTP codes (21 messages each), checked against the plugins' own code lists. Not reviewed by native speakers.
- **`generate` for Kysely wrote statements that could not be run twice.** `generate --if-not-exists` writes `IF NOT EXISTS` on every table, column and index, on PostgreSQL only.
- **Renewing a session ended what was bound to it.** `internalAdapter.renewSession` changes the token and `createdAt` and keeps the id, in the database, in secondary storage and with both; a code checked for a live session uses it, so an OAuth grant issued in that session stays valid.
- **No step-up for an account without two-factor.** `POST /renew-session` takes the account's password and `POST /email-otp/renew-session` a sign-in code sent to the account's own address; both renew the current session through `renewSession` and are rate limited as sign-in is. An account with two-factor on is refused with `SECOND_FACTOR_REQUIRED` (403), by a `session.update.before` hook that does not depend on hook order, and checks a code instead. Known limit: for a session that arrives as a bearer token the refusal comes after the proof is checked, so the answer there says whether the password was right, and a right emailed code is spent.
- **Turning two-factor on or off ended the session and started another**, which ended OAuth grants issued in it. All six places (`enable` for sent codes and with `skipVerificationOnEnable`, `disable`, the first app code, the first sent code, and the passkey step) renew through `renewSessionAfterChange` (`plugins/two-factor/utils.ts`). A session that cannot be renewed does not undo the change: one that ended meanwhile is not brought back, and one an application hook refused keeps its token.
- **The client's `$fetch` error type had no `code`.** Its default error type is now `{ code?, message? }` (`client/config.ts`); a call that names its own keeps it. The `BetterFetch` type handed to plugins is unchanged.
- **Ten email OTP refusals had a message and no code.** Each carries one of eight new codes now (`plugins/email-otp/error-codes.ts`), with its message and status as they were, and all 23 locale packs translate them.
- **An error thrown from a before hook was never translated.** Dispatch ended the request without after hooks, and translation is one. `alsoOnRefusal` (`api/dispatch.ts`) marks an after hook to run for such a refusal as well; only the i18n hook is marked, so no other after hook sees anything new. The refusal's own headers are carried over, and a redirect thrown from a before hook is untouched.
- **The docs did not say which metadata documents an application serves itself.** `plugins/oauth-provider` now lists, for a handler mounted under a base path, which well-known paths reach it and which need a route (the RFC 8414 path-insertion one), with the helpers' `Cache-Control` default and how to set it; `plugins/mcp` says the same of the protected resource document and shows the route.
- **The Expo guide named SDK 55 and said nothing about the app's language.** It now states what the package is developed against (SDK 58, React Native 0.88, read from its `package.json`) and its peer ranges, and shows how to send `Accept-Language` from the client, for one call, and how an email callback reads it. A test sends it through the Expo client.
- **No waitlist or invitation feature.** The `waitlist` plugin (`plugins/waitlist`): a public join that answers the same for any address; invite, list and remove from server code, or over HTTP for the users `canManage` names; an invitation opened by an emailed token that lets its address sign up in any way. The rule sits on `user.create.before`, with an earlier refusal on `/sign-up/email` so that it does not tell registered addresses apart. `signUp: "open"` lifts the rule and keeps the list. The invitation reaches a sign-up by cookie, by the `x-invitation-token` header, or through the OAuth state of a provider sign-in (`addOAuthServerContext`), which is how a native app's provider sign-up is let through; an Expo test covers that. Still refused: a person invited to an organization or provisioned through SSO who has no invitation here.
- **Locale packs left most plugins in English.** All 23 now hold 237 messages: every code of the core (17 were missing) and of the plugins in the main package, and the passkey plugin's. The coverage test reads the code lists from the plugins themselves, so a new code fails it until it is translated. Translated by model, 171 codes at a time; not reviewed by native speakers.
- **A provider account was linked before the second step was passed.** Closed by refusing, not by deferring: where a provider sign-in is held to the second step, a provider that is not linked yet is not linked to an account with two-factor on. The sign-in is refused with `PROVIDER_NOT_LINKED` and writes nothing, and the provider is linked from a signed-in session with `linkSocial`. Core marks the implicit link for the write (`setImplicitAccountLink`, `core/utils/auth-completion.ts`) and the two-factor plugin refuses it in `account.create.before`. The trade: such a person can no longer start with the provider and take the second step in the same sign-in. Deferring the link until the step passes would keep that, at the cost of a pending link stored with the challenge and replayed later; not built. Tested through every caller of the OAuth handler: `/callback/:id`, an ID token, One Tap, the OAuth proxy, and SSO by OIDC and by SAML. Each turns the refusal into its own redirect or JSON answer.
- **A sign-in finished through the OAuth proxy was not held to the second step.** Its two endpoints were missing from `ALL_SIGN_IN_PATHS` (`plugins/two-factor/constant.ts`), found while checking every caller of the OAuth handler against that list. Both are in it now, with a test for each.
- **The rest of what the i18n plugin answered in English.** The packs hold 294 messages now, with the API key and CIBA codes and the SSO plugin's seven declared ones. A refusal before any endpoint (rate limiter, origin check) is translated in the plugin's `onResponse`, which is handed the request and is now called for the rate limiter's answer too; that answer carries `TOO_MANY_REQUESTS`. Only the `header` and `cookie` strategies apply there.

### Security

- **A provider profile with an unverified email is refused only where the provider is configured with `requireEmailVerification`.** The option exists per provider (`concepts/oauth.mdx`) and is off by default, so the earlier wording here (nothing requires it) was wrong. Nami can replace its `databaseHooks.user.create.before` refusal with it. Open: whether the default should be on.

### Sessions and step-up

- **A re-link for more scopes needs a fresh session** because it goes through `/link-social`. Open: whether a provider that is already linked should be exempt.
- **No endpoint sets a password from a fresh session.** `/change-password` needs the current one, and `setPassword` is server-only on purpose (documented, and pinned by `server-only-endpoints.test.ts`): over HTTP a session alone would add a credential. Left as it is; the docs now show the route an application writes around it. Open decision: whether to offer it over HTTP behind an option, held to a fresh session.

### Providers, OAuth and MCP

- **An authorization request waiting at the login page resumes after any sign-in whose request carries `oauth_query`** (`sign-in-flow.mdx`); `oauthProviderClient` adds it. The earlier wording here was wrong: Nami's sign-in calls bypass the client, which is why only one path resumed. To check when Nami moves to the new beta: the social callback and the second step, through the client.

### Docs site

- **`next build` in `docs` failed** while prerendering, from `fumadocs-ui` 16.19.7. Fixed 2026-11-26, three causes: the version dropdown in the sidebar groups its tabs by the page tree, which it reads from the docs layout, and the sidebar is drawn beside that layout (it now gets the tree handed in); the blog used the Glass layout's table of contents, which now reads that layout's context (the blog draws its own from the generic pieces); and the `layout:` variant now matches a direct child of the layout only, so the blog's contents column had no width (the layout marker moved to the column's parent). Built, and both seen in headless Chrome; the search index upload that follows a build (`sync-typesense`) was not run.

### Adapters, CLI and i18n

- **Left in English on purpose:** the OAuth error responses of the OAuth provider (`error`, `error_description`). Client software reads them, and RFC 6749 keeps `error_description` to ASCII. Also: `UNKNOWN_ERROR` is one message for two plugins (captcha says "Something went wrong", passkey "Unknown error"), because a dictionary is keyed by code.
- **SSO errors are mostly not translatable yet.** The packs hold the seven codes `SAML_ERROR_CODES` declares. The package raises errors at about 120 places: 10 use a declared code, 45 write one of 33 codes inline (`SSO_PROVIDER_CHANGED`, `SAML_AUDIENCE_MISMATCH`, …), and the rest give a message alone. Translating them means declaring those codes first. Most reach the browser as a redirect with `error=<code>`, where the application words the message, so the JSON ones (registering and verifying a provider, `/sign-in/sso`) are where it would show.

### Not exercised

- Google and Apple with real credentials, a phone or simulator, Claude.ai itself, and a transaction pooler.
