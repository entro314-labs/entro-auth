# Entro Auth configuration reference

Source of truth: `docs/content/docs/reference/options.mdx`, `docs/content/docs/concepts/session-management.mdx`, `docs/content/docs/concepts/cookies.mdx`, and `packages/core/src/types/init-options.ts`. Defaults below were checked in `packages/entro-auth/src/context/create-context.ts` where noted.

## Environment variables
| Variable | Read by | Notes |
| --- | --- | --- |
| `ENTRO_AUTH_SECRET` | server | Secret when `secret` is not set. 32+ characters, high entropy. |
| `AUTH_SECRET` | server | Fallback after `ENTRO_AUTH_SECRET`. |
| `ENTRO_AUTH_SECRETS` | server | Versioned secrets for rotation, `2:new,1:old`. First entry encrypts. |
| `ENTRO_AUTH_URL` | server | Base URL when `baseURL` is not set. |
| `NEXT_PUBLIC_ENTRO_AUTH_URL`, `PUBLIC_ENTRO_AUTH_URL`, `NUXT_PUBLIC_ENTRO_AUTH_URL` | base URL lookup | Checked after `ENTRO_AUTH_URL`, in that order (`packages/entro-auth/src/utils/url.ts`). |
| `ENTRO_AUTH_TRUSTED_ORIGINS` | server | Comma-separated origins appended to `trustedOrigins` (`packages/entro-auth/src/context/helpers.ts`). |
| `DATABASE_URL` / `CAPYDB_DATABASE_URL` | CapyDB `createDb()` | Only for the CapyDB client. |

Provider credentials (`GITHUB_CLIENT_ID` and so on) are your own names; pass them in `socialProviders`. Never commit `.env`.

On Cloudflare Workers set secrets with `npx wrangler secret put ENTRO_AUTH_SECRET`; local values go in `.dev.vars` or `.env`.

## Core options
| Option | Default | Notes |
| --- | --- | --- |
| `appName` | `"Entro Auth"` | Shown by authenticator apps (two-factor issuer). |
| `baseURL` | `ENTRO_AUTH_URL`, else inferred from the request | String, or `{ allowedHosts, protocol, fallback }` for several hosts. |
| `basePath` | `/api/auth` | A path inside `baseURL` wins. |
| `secret` | `ENTRO_AUTH_SECRET`, `AUTH_SECRET` | Missing in production: initialization fails. |
| `secrets` | none | `[{ version, value }]`, first is current. |
| `trustedOrigins` | the base URL | Array, wildcard patterns, custom schemes, or `async (request) => string[]`. |
| `database` | none (stateless) | Driver, Kysely dialect config `{ dialect, type }`, or adapter. |
| `secondaryStorage` | none | `SecondaryStorage` implementation. |
| `emailAndPassword.enabled` | `false` | Also `minPasswordLength` (8), `maxPasswordLength` (128), `requireEmailVerification`, `sendResetPassword`, `revokeSessionsOnPasswordReset` (`true`). |
| `emailVerification` | | `sendVerificationEmail`, `sendOnSignUp`, `autoSignInAfterVerification`, `expiresIn` (3600 s). |
| `socialProviders` | | Per provider `clientId`, `clientSecret`, optional `redirectURI`, `scope`, `mapProfileToUser`, `disableSignUp`. |
| `plugins` | | Server plugins. |
| `disabledPaths` | | Paths to turn off, such as `/sign-up/email`. |
| `logger` | level `"warn"` | `disabled`, `level`, custom `log`. |
| `onAPIError` | | `throw` (`false`), `onError`, `errorURL` (`/api/auth/error`). |

## session
| Option | Default | Notes |
| --- | --- | --- |
| `expiresIn` | 604800 s (7 days) | Checked in `create-context.ts`. |
| `updateAge` | 86400 s (1 day) | How often use extends the session. |
| `freshAge` | 86400 s (1 day) | `0` disables the freshness check. Checked in `create-context.ts`. |
| `disableSessionRefresh` | `false` | Never extend. |
| `deferSessionRefresh` | not set | `GET /get-session` read-only; returns `needsRefresh`. |
| `cookieCache.enabled` | `false` | Signed `session_data` cookie. |
| `cookieCache.maxAge` | 300 s | |
| `cookieCache.strategy` | `"compact"` | `"jwt"`, `"jwe"`. |
| `cookieCache.refreshCache` | `false` | For stateless setups; `true` refreshes at 80% of `maxAge`. |
| `storeSessionInDatabase` | `false` | With secondary storage, keep sessions in the database too. |
| `preserveSessionInDatabase` | `false` | Keep database rows when deleted from secondary storage. |
| `additionalFields` | | Extra columns; set `input: false` for server-only fields. |

## account
- `accountLinking.enabled` (`true`), `trustedProviders`, `allowDifferentEmails`, `disableImplicitLinking` (`false`; when `true`, a same-email provider sign-in is refused with `account_not_linked`), `updateUserInfoOnLink` (`false`).
- `encryptOAuthTokens` (`true`). Turn it off only if you encrypt provider tokens yourself in `databaseHooks`.
- `storeStateStrategy`: `"database"` when a database or secondary storage exists, `"cookie"` otherwise.
- `storeAccountCookie`: `false`, `true` automatically without a database.

## rateLimit
- `enabled`: `true` in production, `false` in development.
- `window` 10 s, `max` 100, `customRules` per path (`false` turns a path off), `storage` `"memory"` / `"database"` / `"secondary-storage"`, `modelName` `"rateLimit"`.
- Serverless and Workers keep no memory between requests: use database or secondary storage, and create the `rateLimit` table before deploying.

## advanced
| Option | Default | Notes |
| --- | --- | --- |
| `ipAddress.ipAddressHeaders` | `["x-forwarded-for"]` | List only headers your proxy overwrites. |
| `ipAddress.trustedProxies` | none | IPs or CIDR ranges of proxies that append to the header. |
| `ipAddress.disableIpTracking` | `false` | Also turns off HTTP rate limiting. |
| `trustedProxyHeaders` | `false` | Lets `x-forwarded-host` / `x-forwarded-proto` shape the base URL. |
| `useSecureCookies` | secure in production | Force `Secure` everywhere. |
| `cookiePrefix` | `entro-auth` | Cookie names are `${prefix}.${name}`. |
| `cookies` / `defaultCookieAttributes` | | Rename cookies, set attributes. |
| `crossSubDomainCookies` | off | `{ enabled, domain, additionalCookies }`; narrowest domain. |
| `database.generateId` | random base62 | Function, `false`, `"serial"`, `"uuid"`. |
| `database.joins` | `false` | Fewer round trips on supporting adapters. |
| `database.validateSchema` | `true` outside production | Compares the schema before the first request. |
| `database.defaultFindManyLimit` | 100 | |
| `backgroundTasks.handler` | none | `waitUntil`; eventual consistency. |
| `skipTrailingSlashes` | `false` | |
| `disableCSRFCheck` / `disableOriginCheck` | `false` | Security risk. Use `trustedOrigins` instead. |

## Hooks
```ts
import { entroAuth } from "entro-auth";
import { APIError, createAuthMiddleware } from "entro-auth/api";

export const auth = entroAuth({
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const body = ctx.body;
      const email =
        typeof body === "object" && body !== null && "email" in body ? body.email : undefined;
      if (typeof email !== "string" || !email.endsWith("@example.com")) {
        throw new APIError("BAD_REQUEST", { message: "Use your example.com address" });
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          // Runs after commit: send the welcome email here.
        },
      },
    },
  },
});
```

The `before` hook also refuses sign-ups for an address that already exists; `databaseHooks.user.create.before` never runs for those, because no user is created.
