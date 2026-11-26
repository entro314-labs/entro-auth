---
name: entro-auth-setup
description: Add Entro Auth (@entro314labs/entro-auth) to a new or existing TypeScript project end to end. Covers detecting the framework and database, installing, ENTRO_AUTH_SECRET and ENTRO_AUTH_URL, the auth.ts file, picking an adapter (built-in Kysely with PostgreSQL, MySQL, SQLite or MS SQL, Drizzle, CapyDB, memory), creating the schema with the CLI (migrate or generate), mounting the route handler (Next.js, TanStack Start, SvelteKit, Nuxt, Hono, Express, Expo, Cloudflare Workers), the auth client, a first sign-in method, protecting routes, and checking it with a real sign-up and sign-in. Use when the user asks to install, set up, add or initialize Entro Auth, wire auth into an app, run the entro-auth CLI init, migrate or generate commands, or debug a fresh setup that returns 404, has no tables, or never sets a session cookie.
---

# Entro Auth: project setup

Source of truth: `docs/content/docs/installation.mdx`, `docs/content/docs/basic-usage.mdx`, `docs/content/docs/concepts/cli.mdx`, `docs/content/docs/integrations/`, `docs/content/docs/adapters/`, and the CLI at `packages/cli/src/commands/init/` in the Entro Auth repository. For an installed app, read the types in `node_modules/@entro314labs/entro-auth`. They match the installed version; this skill describes `1.8`.

References:
- [references/frameworks.md](references/frameworks.md): route handler, client and route protection per framework.
- [references/databases.md](references/databases.md): adapter snippets and the schema command for each database.

## 1. Look at the project first
1. Read `package.json`:
   - Framework: `next`, `nuxt`, `@sveltejs/kit`, `@tanstack/react-start`, `hono`, `express`, `expo`. A `wrangler.jsonc` or `wrangler.toml` means Cloudflare Workers.
   - Database: `pg`, `postgres`, `mysql2`, `better-sqlite3`, `tedious`, `drizzle-orm`, `@capydb/drizzle`, or an existing Kysely instance.
   - Package manager: the lockfile. Use the one the project already uses.
2. Look for an existing auth file. The CLI searches for `auth.ts` (also `auth.server.ts` or `auth/index.ts`) in the project root, `lib/`, `utils/`, `server/`, `lib/server/`, `server/auth/` and `auth/`, each also under `src/` or `app/` (`packages/cli/src/utils/config-paths.ts`). If one exists, extend it instead of starting over.
3. The project must be ESM. CommonJS is not supported (`docs/content/docs/integrations/express.mdx`).
4. Separate client and server apps (for example Expo plus an API): install the package in both.

## 2. The CLI `init` command (optional)
`npx @entro314labs/entro-auth-cli@latest init` sets up a project by asking questions. From `packages/cli/src/commands/init/index.ts`:
- It needs a `package.json`, and **it only runs in an interactive terminal**. Without a TTY, or with `CI` set, it exits with code 2. An agent should not run it: offer it to the user to run in their own terminal, or follow the manual steps below.
- In order, it:
  1. installs `@entro314labs/entro-auth` if missing;
  2. writes `ENTRO_AUTH_SECRET` and `ENTRO_AUTH_URL` to `.env` if they are missing;
  3. picks the auth file (default `src/lib/auth.ts` or `lib/auth.ts`);
  4. offers a database: Kysely with SQLite (better-sqlite3, `node:sqlite` or `bun:sqlite`), MySQL, PostgreSQL or MS SQL; Drizzle with SQLite, MySQL or PostgreSQL; stateless; or skip. CapyDB and the memory adapter are not offered;
  5. offers `migrate` (Kysely) or schema generation (Drizzle), email and password, and social providers;
  6. writes a route handler file when it detects Astro, React Router v7, Next.js (App Router, or Pages Router with `toNodeHandler`), Nuxt, SvelteKit, SolidStart or TanStack Start (React or Solid). It detects Hono, Express, Fastify, Elysia and Nitro but writes no handler for them. Detection uses the package names in `packages/cli/src/commands/init/configs/frameworks.config.ts`;
  7. offers an auth client file.
- **An existing auth file is left as it is.** When an `auth.ts` already exists in a usual location, `init` says so and skips the database, email and password, and provider steps. Add those to the file by hand.
- **CLI versions up to and including `1.8.0-rc.2` behave differently.** They:
  - write a newly generated config over an existing auth file;
  - don't detect `@tanstack/react-start`, `@tanstack/solid-start` or `@solidjs/start`;
  - write the App Router handler into a Pages Router project;
  - end by offering to open a hosted onboarding page.

  With those versions, don't run `init` on a project that has an auth config, and replace a Pages Router handler with the one in [references/frameworks.md](references/frameworks.md#nextjs).
- Flags in source: `--cwd`, `--config`, `--package-manager`, plus per-plugin flags for a plugin step that is currently skipped. Older docs listed `--name`, `--framework`, `--plugins` and `--database`, but the command doesn't register them.

## 3. Manual setup
1. **Install**: `pnpm add @entro314labs/entro-auth` (or the project's package manager).
2. **Environment** (`.env`, never committed):
   - `ENTRO_AUTH_SECRET`: run `npx @entro314labs/entro-auth-cli@latest secret`. It prints one line, `ENTRO_AUTH_SECRET=<64 hex characters>`, to stdout. `openssl rand -base64 32` also works. Use a different secret per environment.
   - `ENTRO_AUTH_URL`: the origin of the app, for example `http://localhost:3000`.
   - What the library does (`packages/entro-auth/src/context/create-context.ts`): with no secret, it uses a built-in default and **throws in production**. A secret under 32 characters, or one that looks low-entropy, only logs a warning. Without a base URL it logs a warning and takes the origin from each request, and callbacks and redirects may break.
   - The base URL is also read from `NEXT_PUBLIC_ENTRO_AUTH_URL`, `PUBLIC_ENTRO_AUTH_URL` and `NUXT_PUBLIC_ENTRO_AUTH_URL` (`packages/entro-auth/src/utils/url.ts`). To rotate a secret later, use `ENTRO_AUTH_SECRETS` (see `docs/content/docs/installation.mdx`).
3. **Auth file**: create `auth.ts` in one of the locations from step 1.2 and export the instance as `auth` (or as the default export). Elsewhere, pass `--config <path>` to every CLI command.
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";

   export const auth = entroAuth({
     // database: see step 4
     emailAndPassword: { enabled: true },
   });
   ```
4. **Database**: pick by what the project already has. Snippets are in [references/databases.md](references/databases.md).

   | Project has | Use | Schema command |
   | --- | --- | --- |
   | `pg`, `mysql2`, `better-sqlite3`, `node:sqlite`, `bun:sqlite`, MS SQL via Kysely | built-in Kysely: pass the pool or database directly | `migrate` |
   | `drizzle-orm` v1 | `drizzleAdapter` | `generate`, then `drizzle-kit` |
   | CapyDB (`@capydb/drizzle`) | `capydbAdapter` from `@entro314labs/entro-auth-capydb` | `generate`, then `drizzle-kit` on the direct URL |
   | nothing, tests or a throwaway demo | `memoryAdapter` | none; data is lost on restart |

   Leaving `database` out entirely is a different mode, stateless sessions in a cookie. Most plugins need a database (`docs/content/docs/installation.mdx`).
5. **Schema**:
   - Built-in Kysely: `npx @entro314labs/entro-auth-cli@latest migrate` creates the tables directly.
   - Drizzle and CapyDB: `npx @entro314labs/entro-auth-cli@latest generate` writes the schema file, then `npx drizzle-kit generate` and `npx drizzle-kit migrate`.
   - Where `generate` writes: without `--output`, Drizzle and CapyDB get `./auth-schema.ts` in the directory you run it from, and Kysely gets a timestamped `.sql` file there (`packages/cli/src/commands/generate.ts`, `packages/drizzle-adapter/src/generate-drizzle-schema.ts`). If `auth.ts` imports `./auth-schema` from `src/lib/`, pass `--output src/lib/auth-schema.ts`.
   - `generate` with Kysely writes only what the database lacks, so the database must be reachable.
   - In CI or from an agent, add `--yes`, because the CLI cannot prompt there.
   - Run the schema step again after **every** plugin you add.
   - `npx @entro314labs/entro-auth-cli@latest check` verifies that the configured schema can hold what Entro Auth writes. With Kysely it reads the live database. With Drizzle and CapyDB it reads the schema object, so it passes before the migration is applied.
6. **Route handler**: mount `auth.handler` on `/api/auth/*`. `basePath` defaults to `"/api/auth"`, and the handler path must match it. Per-framework code is in [references/frameworks.md](references/frameworks.md).
   Check: `GET <ENTRO_AUTH_URL>/api/auth/ok` answers 200 with `{"ok":true}`. A 404 means the route is not mounted where `basePath` says.
7. **Client**: import `createAuthClient` from the subpath for the UI library: `@entro314labs/entro-auth/react`, `@entro314labs/entro-auth/vue`, `@entro314labs/entro-auth/svelte`, `@entro314labs/entro-auth/solid`, or `@entro314labs/entro-auth/client` for plain JavaScript.
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/react";

   export const authClient = createAuthClient({
     // baseURL only when the auth server is on another origin.
     // With a custom basePath, give the full URL including the path.
   });
   ```
8. **First sign-in method**:
   - Email and password: `emailAndPassword: { enabled: true }`. The minimum password length is 8 (`minPasswordLength`). Sign-up signs the user in unless `autoSignIn: false`. Use `authClient.signUp.email({ email, password, name })`, `authClient.signIn.email({ email, password })` and `authClient.signOut()`.
   - A social provider: add it under `socialProviders` with `clientId` and `clientSecret` from env, and register `<ENTRO_AUTH_URL>/api/auth/callback/<provider>` as the redirect URL at the provider. Sign in with `authClient.signIn.social({ provider, callbackURL })`. Each provider has its own page in `docs/content/docs/authentication/`. For operator setup (Google, Apple), button design under each provider's guidelines with official brand assets, and the legal pages, use the `entro-auth-social-providers` skill.
   - Call client methods from the browser or app, not from server code. On the server, use `auth.api.*` and pass the request headers.
9. **Protect routes**: two kinds of checks.
   - **Cookie check** (`getSessionCookie(request)` from `@entro314labs/entro-auth/cookies`): this only sees whether a session cookie is present and **does not validate it**. Use it only for optimistic redirects in edge middleware. If you changed the cookie name or prefix, pass the same values to it.
   - **Full session check** (`await auth.api.getSession({ headers })`): this validates the session and returns `{ user, session }`, or `null` when there is no session. Use it in every page, loader, action and API route that reads or changes protected data.
   - Calling `getSession` without headers is invalid usage. With headers but no cookie, it validly returns `null`.
10. **Cookies from server code**: when server code calls an endpoint that sets cookies (sign-in or sign-out in a server action), add the framework's cookie plugin as the **last** plugin: `nextCookies()`, `sveltekitCookies(getRequestEvent)` or `tanstackStartCookies()`. Details are in [references/frameworks.md](references/frameworks.md).

## 4. Verify with a real sign-up and sign-in
Do this against the running dev server, not only with types. Send an `Origin` header equal to `ENTRO_AUTH_URL`. From `packages/entro-auth/src/api/middlewares/origin-check.ts`:
- Sign-up and sign-in check any `Origin` that is sent. Other POSTs check it only when the request carries cookies.
- An untrusted origin is refused with `INVALID_ORIGIN`.
- A POST that carries cookies but no origin is refused with `MISSING_OR_NULL_ORIGIN`.

The sequence below follows the route and middleware source. It was not run against a live server while this skill was written (not verified).
```sh
BASE=http://localhost:3000
curl -s $BASE/api/auth/ok
curl -s -c jar -H "Origin: $BASE" -H "Content-Type: application/json" \
  -d '{"email":"setup-check@example.com","password":"a-long-test-password","name":"Setup Check"}' \
  $BASE/api/auth/sign-up/email
curl -s -b jar $BASE/api/auth/get-session
curl -s -b jar -c jar -X POST -H "Origin: $BASE" $BASE/api/auth/sign-out
curl -s -c jar -H "Origin: $BASE" -H "Content-Type: application/json" \
  -d '{"email":"setup-check@example.com","password":"a-long-test-password"}' \
  $BASE/api/auth/sign-in/email
curl -s -b jar $BASE/api/auth/get-session
```
- Sign-up returns `user` and a `token`. A `token` of `null` means no session was made, because `autoSignIn: false` or `requireEmailVerification` is on.
- In that mode, signing up again with the same email returns the same kind of answer, so the response does not reveal that the account exists. Otherwise a duplicate email fails with `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`.
- `get-session` returns the session after sign-up and after sign-in, and `null` after sign-out.
- Then do the same from the UI once, and check that the browser stores the `entro-auth.session_token` cookie (with a `__Secure-` prefix when `ENTRO_AUTH_URL` is `https://`).
- For a social provider, an authorize URL coming back proves only the client ID and redirect URL. Only a finished sign-in proves the secret.
- Delete the check user afterwards.

## Common mistakes
- Deploying before the schema step, or adding a plugin without running `migrate` or `generate` again.
- Running `migrate` with Drizzle or CapyDB. It only applies to the built-in Kysely adapter; use `generate` and `drizzle-kit`.
- Body-parsing middleware (`express.json()`) mounted before the Express handler. It consumes the request body first.
- Treating `getSessionCookie` as authentication.
- A client `baseURL` without the path when `basePath` is not `/api/auth`.
- A frontend on another origin that is missing from `trustedOrigins`, or CORS set without `credentials: true`.
- An auth instance at module scope on a socket-based database client in Cloudflare Workers. Use `perRequest` (see [references/frameworks.md](references/frameworks.md)).
- The same `ENTRO_AUTH_SECRET` in development and production, or a secret committed to the repo.

## Testing
- Use `getTestInstance()` from `@entro314labs/entro-auth/test`. It returns `{ auth, client, signInWithTestUser, signInWithUser, sessionSetter, runWithUser, ... }` on an in-memory SQLite database with email and password on. Pass extra options as the first argument.
- Pass client plugins through `clientOptions.plugins` in the second argument. Do not create a separate client with `createAuthClient()`.
- For setup code, assert the end result: `client.signUp.email` returns a `token`, and `auth.api.getSession({ headers })` with the returned cookie gives back that `user.id`.
- `testWith: "postgres"` or `"mysql"` runs against Docker databases (`docker compose up -d`).
