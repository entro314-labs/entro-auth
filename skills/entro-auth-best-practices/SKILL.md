---
name: entro-auth-best-practices
description: Configure and maintain Entro Auth (@entro314labs/entro-auth) in an existing project. Covers the entroAuth server instance (baseURL and ENTRO_AUTH_URL, secret and ENTRO_AUTH_SECRET, database, trustedOrigins, session expiry, freshAge and cookie cache, advanced options), the auth client, database adapters and when to run migrate or generate, pairing server and client plugins, environment variables, calling auth.api on the server with headers, hooks and databaseHooks, TypeScript inference with $Infer, runtime portability (Cloudflare Workers included), the fork-specific packages, finding the docs for the installed version, and explaining an error code. Use when the user sets up, reviews, debugs or changes an Entro Auth configuration, adds a plugin or adapter, asks what an Entro Auth option or error code means, or calls auth.api from server code.
---

# Entro Auth: everyday configuration

Source of truth: `docs/content/docs/installation.mdx`, `docs/content/docs/reference/options.mdx`, `docs/content/docs/concepts/` and `docs/content/docs/adapters/` in the Entro Auth repository, and the option types in `packages/core/src/types/init-options.ts`. This skill describes `1.8`. For an installed app, the installed version wins: see "Find the docs for the installed version".

Option reference and environment variables: [references/configuration.md](references/configuration.md). Adapters, schema and per-request databases: [references/database.md](references/database.md).

## Find the docs for the installed version
1. Read the version: `node_modules/@entro314labs/entro-auth/package.json`, or run `npx @entro314labs/entro-auth-cli@latest info` (it redacts secrets).
2. Read the types it ships. Options are typed in `@entro314labs/entro-auth-core` (its `dist/index.d.mts` and the files it re-exports). Where that package sits in `node_modules` depends on the package manager (under pnpm it is not at the top level); resolve it from `@entro314labs/entro-auth`. The `.d.mts` files match the installed version; prefer them over memory.
3. In the repository, the docs live in `docs/content/docs/`: `reference/options.mdx` for every option, `concepts/` for sessions, hooks, database, client, TypeScript, `plugins/` per plugin, `guides/1-8-upgrade-guide.mdx` for behavior that changed in 1.8.
4. Packages move together. `npx @entro314labs/entro-auth-cli@latest upgrade` moves `@entro314labs/entro-auth` and the `@entro314labs/entro-auth-*` release-train packages to the CLI's version. Never mix minor versions across them.

## The server instance
1. One file exports the instance as `auth` (or default), usually `auth.ts` in the project root, `lib/` or `utils/` (also under `src/`). The CLI searches those places; for any other location pass `--config`.
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";
   import { Pool } from "pg";

   export const auth = entroAuth({
     appName: "My App",
     baseURL: process.env.ENTRO_AUTH_URL,
     database: new Pool({ connectionString: process.env.DATABASE_URL }),
     trustedOrigins: ["https://app.example.com"],
     emailAndPassword: { enabled: true },
   });
   ```
   On Cloudflare Workers, a module-scope `Pool` like this fails; see "Runtime portability".
2. **Base URL.** Set `baseURL` or `ENTRO_AUTH_URL`. Without both, the origin is inferred from each request and a warning is logged; callbacks and redirects can break. For several hosts (preview deployments), use the object form `{ allowedHosts, protocol, fallback }`; its hosts are added to `trustedOrigins`. Forwarded host and proto headers are ignored unless `advanced.trustedProxyHeaders: true`.
3. **Secret.** Read from `secret`, then `ENTRO_AUTH_SECRET`, then `AUTH_SECRET`. At least 32 characters, high entropy (`npx @entro314labs/entro-auth-cli@latest secret` or `openssl rand -base64 32`). With no secret, a built-in default is used outside production, and initialization fails in production (`packages/entro-auth/src/context/create-context.ts`). Rotate with `secrets: [{ version, value }]` or `ENTRO_AUTH_SECRETS=2:new,1:old`: the first entry encrypts, the rest only decrypt.
4. **Database.** Pass a driver (`pg` `Pool`, `mysql2/promise` pool, a SQLite database, a Kysely dialect) for the built-in Kysely adapter, or an adapter (`drizzleAdapter`, `capydbAdapter`). No database means stateless mode: sessions live in a signed cookie and most plugins stop working.
5. **Trusted origins.** The base URL is trusted. Add every other origin that sends requests or appears in `callbackURL`/`redirectTo`: an array, wildcard patterns (`https://*.example.com`), custom schemes (`myapp://`), or an async function. The function gets `undefined` at start-up and on some `auth.api` calls; return the defaults then. `ENTRO_AUTH_TRUSTED_ORIGINS` (comma-separated) is appended.
6. Mount the handler on `/api/auth/*` (or your `basePath`). `auth.handler` takes a standard `Request` and returns a `Response`; framework helpers exist (`toNextJsHandler` from `@entro314labs/entro-auth/next-js`, `toNodeHandler` from `@entro314labs/entro-auth/node`, `svelteKitHandler`, `toSolidStartHandler`). In Express, mount the handler before `express.json()`.

Check: `npx @entro314labs/entro-auth-cli@latest check --config <path>` runs the setup checks, including the schema.

## Sessions
- `session.expiresIn` (default 7 days) and `session.updateAge` (default 1 day): a session used after `updateAge` is extended. `disableSessionRefresh: true` stops that. `deferSessionRefresh: true` makes `GET /get-session` read-only for read replicas; the client then refreshes with POST.
- `session.freshAge` (default 1 day, `0` disables): sensitive endpoints refuse an older sign-in with `SESSION_NOT_FRESH` (403). In 1.8 that includes `linkSocial`, `changeEmail` without confirmation by the current address, `listSessions`, and `deleteUser` without a password. Handle it in one place: re-authenticate (password through `/renew-session`, an emailed code, or a two-factor code), then retry. Do not lower security by setting `freshAge: 0` to make the error go away.
- `session.cookieCache: { enabled: true, maxAge: 300 }` stores the session in a signed `session_data` cookie so `getSession` skips the database. Strategies: `"compact"` (default), `"jwt"`, `"jwe"` (encrypted). Trade-off: a revoked session still passes cached reads on other devices until `maxAge`. Pass `query: { disableCookieCache: true }` to `getSession` where that matters. With a server-side store, passkey registration, two-factor enrollment, social linking, organization invitations, phone number changes and device-code approval check the store anyway.
- `secondaryStorage` (the `SecondaryStorage` interface: `get`, `getAndDelete`, `increment`, `set`, `delete`) moves sessions, verification values and rate-limit counters to a key-value store. Add `session.storeSessionInDatabase: true` to keep sessions in the database too. Cloudflare Workers KV cannot meet that contract.

## Advanced options worth knowing
- `advanced.ipAddress.ipAddressHeaders`: where the client IP comes from (default `x-forwarded-for`). List only headers your proxy overwrites. Rate limiting and session IPs depend on it. Behind Cloudflare use the `cloudflare()` plugin.
- `advanced.useSecureCookies`, `advanced.cookiePrefix` (default prefix `entro-auth`), `advanced.crossSubDomainCookies: { enabled, domain }` (use the narrowest domain), `advanced.defaultCookieAttributes`.
- `advanced.database`: `generateId` (function, `false`, `"serial"`, `"uuid"`), `joins` (default `false`), `validateSchema` (default on outside production), `defaultFindManyLimit` (100).
- `advanced.backgroundTasks.handler`: pass `waitUntil` on Vercel or Cloudflare to defer non-critical work. This makes some writes eventually consistent.
- `rateLimit`: on in production only unless `enabled` is set; `storage` is `"memory"` by default. Serverless needs `"database"` or secondary storage.
- `advanced.disableCSRFCheck` and `advanced.disableOriginCheck` remove protections. Don't suggest them to fix an origin error; add the origin to `trustedOrigins`.

## The client
1. Import `createAuthClient` from the entry for the framework: `@entro314labs/entro-auth/react`, `@entro314labs/entro-auth/vue`, `@entro314labs/entro-auth/svelte`, `@entro314labs/entro-auth/solid`, or `@entro314labs/entro-auth/client` for plain TypeScript.
2. Pass `baseURL` when the auth server is on another origin, with the path when it is not `/api/auth`.
3. Most methods return `{ data, error }`; `error` carries `message`, `status`, `statusText` and `code`. Compare `error.code` against `authClient.$ERROR_CODES` keys, not against messages.
4. In SSR apps, fetch the session on the server with `auth.api.getSession` and hand it to `authClient.hydrateSession` to avoid a loading flash.
5. Non-browser clients (Expo, React Native) set `disableDefaultFetchPlugins: true` or use the Expo client plugin.

## Database and schema
| Setup | Command |
| --- | --- |
| Built-in Kysely adapter (driver passed directly) | `npx @entro314labs/entro-auth-cli@latest migrate` applies the missing tables and columns |
| Kysely, but you apply SQL yourself | `npx @entro314labs/entro-auth-cli@latest generate` writes only what the database lacks |
| Drizzle or CapyDB | `npx @entro314labs/entro-auth-cli@latest generate`, then your ORM's migration tool |
| No CLI access (Workers, D1) | `getMigrations(auth.options)` from `@entro314labs/entro-auth/db/migration`, Kysely only |

- Rerun the schema step after **every** plugin added, `additionalFields` change or upgrade that adds columns, before deploying. The runtime schema check otherwise fails requests with an error naming the fix. `check schema` verifies ahead of time; for Drizzle it checks the schema object, not whether migrations ran.
- In CI pass `--yes`. For Kysely, `generate` reads the configured database, so it must be reachable; Drizzle can generate without a connection (`--adapter drizzle --dialect <db>`).
- With an adapter (Drizzle, CapyDB), import `entroAuth` from `@entro314labs/entro-auth/minimal` to drop Kysely from the bundle; built-in migrations are then unavailable.
- Details per database: [references/database.md](references/database.md).

## Plugins
1. Server: import from `@entro314labs/entro-auth/plugins` (or the plugin's own package) and add to `plugins`.
2. Schema: run migrate or generate (above). Most plugins add tables or columns.
3. Client: add the matching client plugin from `@entro314labs/entro-auth/client/plugins` (or the plugin package's client entry, such as `@entro314labs/entro-auth-passkey/client`) to `createAuthClient({ plugins })`. Without it the client has no methods and no inferred types for that plugin.
4. Cookie-bridging plugins go **last** in the array: `nextCookies()` (`@entro314labs/entro-auth/next-js`) for Next.js server actions, `tanstackStartCookies()` (`@entro314labs/entro-auth/tanstack-start`) for TanStack Start.
5. Prefer configuring the plugin over patching core. Plugin docs: `docs/content/docs/plugins/`.

## Calling auth.api on the server
- Pass `{ body, query, headers }`. Endpoints that read the session need the request headers: `auth.api.getSession({ headers: await headers() })` in Next.js, `request.headers` elsewhere. A call without headers is invalid usage; a call with headers but no session cookie returns `null`.
- To get cookies back, pass `returnHeaders: true` (returns `{ headers, response }`) or `asResponse: true` (returns a `Response`). Forward `Set-Cookie` to the browser, or use `nextCookies()` / `tanstackStartCookies()`.
- Errors throw an `APIError`. Test with `isAPIError(error)` from `@entro314labs/entro-auth/api`, not `instanceof`.
- Some responses carry extra keys that the type does not infer (for example `twoFactorRedirect`); test with `"key" in response`.

## Hooks and databaseHooks
- `hooks.before` / `hooks.after` each take **one** `createAuthMiddleware` function; branch on `ctx.path`. Throw `new APIError("BAD_REQUEST", { message })` to refuse. In an `after` hook, check `ctx.context.newSession` for `null`: plugin after hooks see `null` while a second factor is pending. Top-level `hooks.after` runs earlier and can still see that pending session, so a non-null value there does not prove the second step passed.
- `databaseHooks.{user,session,account,verification}.{create,update,delete}.{before,after}`: `before` returns `false` to abort or `{ data }` to replace the payload; `after` runs after commit. Send emails and call other services from `after`, not `before`.
- To reject new accounts by email domain, return `false` from `databaseHooks.user.create.before`. Since 1.8, throwing from `sendVerificationEmail` no longer rolls back a sign-up.
- Use `ctx.context.runInBackground` / `runInBackgroundOrAwait` for work that should not block the response.

## TypeScript
- Enable `strict` (or at least `strictNullChecks`). Avoid `declaration` and `composite` if inference hits the serialization limit.
- `typeof auth.$Infer.Session` on the server and `typeof authClient.$Infer.Session` on the client give `{ session, user }` including plugin fields.
- Extra columns: `user.additionalFields` / `session.additionalFields`. Set `input: false` on anything the user must not set (roles, flags); input defaults to `true`.
- On the client, `inferAdditionalFields<typeof auth>()` (with `import type { auth }`) in the same project, or pass the field shapes when client and server are separate.
- Never type around the library with `any` or casts; read the shipped types.

## Runtime portability
- Keep the auth file free of runtime-specific APIs: use `Uint8Array` (not `Buffer`) and web `Request`/`Response`. Entro Auth itself uses `node:crypto` and `AsyncLocalStorage`. CommonJS is not supported.
- Cloudflare Workers: `nodejs_compat` before compatibility date `2026-08-04`; `process.env` holds secrets from `2025-04-01` (otherwise pass `env.ENTRO_AUTH_SECRET` from `cloudflare:workers`). A module-scope instance on a TCP driver fails once two requests overlap: use an HTTP driver or `perRequest` from `@entro314labs/entro-auth-cloudflare`. See `docs/content/docs/guides/cloudflare.mdx`.
- SQLite drivers differ by runtime: `better-sqlite3`, `node:sqlite` (`DatabaseSync`), `bun:sqlite`.
- Deno: the repository targets it, but the docs have no Deno setup page (not verified).

## Fork-specific packages
| Package | What it is for |
| --- | --- |
| `@entro314labs/entro-auth-cloudflare` | `cloudflare()` reads the client IP from `CF-Connecting-IP`; `perRequest` builds one auth instance per request for TCP drivers |
| `@entro314labs/entro-auth-tanstack-start` | `authHandlers` for the auth route with a per-request instance, `sessionToken` / `tokenStore` for a JWT to call another API during SSR and in the browser. Distinct from `tanstackStartCookies` in the main package |
| `@entro314labs/entro-auth-i18n` | `i18n()` translates error messages by locale; `locales` ships built-in translations |
| `@entro314labs/entro-auth-iris` | Handlers (`signInHandlers`, `signUpHandlers`, account and organization handlers) that connect Iris UI blocks to an Entro Auth client |
| `@entro314labs/entro-auth-capydb` | `capydbAdapter` (Drizzle on CapyDB with row-level-security context and pause retries) and `capydbKvStorage` (from `@entro314labs/entro-auth-capydb/kv`) as secondary storage |
| `@entro314labs/entro-auth-drizzle-adapter` | `drizzleAdapter` for Drizzle ORM v1 (Relations v2); also re-exported as `@entro314labs/entro-auth/adapters/drizzle` |
| `@entro314labs/entro-auth-kysely-adapter` | The built-in Kysely adapter behind direct driver connections; a dependency of the main package. No docs page; whether apps ever install it directly is not verified |
| `@entro314labs/entro-auth-expo` | `expo()` server plugin and `expoClient` (from `@entro314labs/entro-auth-expo/client`) for Expo and React Native: deep-link social sign-in, secure cookie storage |

## Explaining an error code
1. Note where it appeared: `error.code` on the client or an `APIError` body (for example `SESSION_NOT_FRESH`), or `?error=` on a redirect or the error page (default `/api/auth/error`), for example `state_mismatch`. Redirects can carry uppercase codes too, such as `PROVIDER_NOT_LINKED`.
2. Look it up:
   - First `docs/content/docs/reference/errors/`: one page per redirect error code with causes and fixes.
   - No page there: `git grep -n CODE -- packages`. Core codes are in `packages/core/src/error/codes.ts`, plugin codes in each plugin's `error-codes.ts` (two-factor: `packages/entro-auth/src/plugins/two-factor/error-code.ts`). Follow a throw site (`APIError.from("FORBIDDEN", ...)`) for the HTTP status and the condition.
   - Check `docs/content/docs/guides/1-8-upgrade-guide.mdx` for codes whose behavior changed.
3. Explain to the user: what triggered it (the condition at the throw site), the status, and the fix in their configuration or flow. Say whether it is invalid usage, a valid refusal (such as a stale session), or a misconfiguration (such as a missing trusted origin).

## Common mistakes
- Shipping without `baseURL`/`ENTRO_AUTH_URL` or with the default secret.
- Adding a plugin and deploying before migrate/generate ran.
- Server plugin without its client plugin, or `nextCookies()` not last.
- `auth.api.getSession()` without headers.
- Fixing an origin error with `disableCSRFCheck` instead of `trustedOrigins`.
- Enabling cookie cache and expecting revocation to take effect at once everywhere.
- A module-scope instance on a pooled TCP driver in a Worker.
- `additionalFields` without `input: false` on privileged fields.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test`. It returns `{ auth, client, sessionSetter, signInWithTestUser, db, ... }` on an in-memory SQLite database; `testWith: "postgres"` or `"mysql"` switches databases. Pass client plugins in `clientOptions.plugins` instead of creating a second client:
```ts
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { twoFactor } from "@entro314labs/entro-auth/plugins";
import { twoFactorClient } from "@entro314labs/entro-auth/client/plugins";

const { auth, client, signInWithTestUser } = await getTestInstance(
  { plugins: [twoFactor()] },
  { clientOptions: { plugins: [twoFactorClient()] } },
);
```
Assert an outcome specific to the behavior under test: a stored value, a response field, or a cookie the step sets.
