<div align="center">

<img src=".github/readme/hero.svg" width="100%" alt="Entro Auth. Auth for people and agents. Hardened authentication for TypeScript with post-quantum signatures and EU eID, running in your app on your database. Node.js 24.7 or later, Bun, Deno and Cloudflare Workers.">

<br><br>

<a href="#install"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/pill-install-dark.svg"><img src=".github/readme/pill-install-light.svg" height="40" alt="Install"></picture></a>&nbsp;<a href="https://entroauth.com/docs/introduction"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/pill-docs-dark.svg"><img src=".github/readme/pill-docs-light.svg" height="40" alt="Docs"></picture></a>&nbsp;<a href="https://www.npmjs.com/package/entro-auth"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/pill-npm-dark.svg"><img src=".github/readme/pill-npm-light.svg" height="40" alt="npm"></picture></a>&nbsp;<a href="https://github.com/entro314-labs/entro-auth/releases"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/pill-releases-dark.svg"><img src=".github/readme/pill-releases-light.svg" height="40" alt="Releases"></picture></a>

</div>

<br>

Entro Auth is authentication that runs inside your TypeScript app, against your own database. One
`entroAuth()` call gives you sign-in and sessions; plugins add two-factor, passkeys, organizations, an OAuth
and OpenID Connect provider, enterprise SSO, verified EU identity and auth for AI agents. The options you
pass on the server shape the client's methods and types.

It's built to be safe when you change nothing. A password reset signs out every device. Provider tokens
are encrypted in your database. A JWT plugin started today creates ML-DSA-65 keys, a signature that a
quantum computer isn't known to break.

## What it does

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/capabilities-dark.svg"><img src=".github/readme/capabilities-light.svg" width="100%" alt="Eight capabilities. 01 Post-quantum: New JWT keys are ML-DSA-65 by default, the provider accepts ML-DSA client keys, and passkeys offer it first. 02 Hardened: A password reset ends sessions and grants, OAuth tokens are encrypted at rest, and sensitive actions need a fresh session. 03 EU identity: Sign in with a national eID and verify a user before a payout, through OpsisID over PKCE and pushed requests. 04 Agents: The Agent Auth Protocol: agent identity, capability grants, approvals and short-lived signed JWTs. 05 Identity provider: OAuth 2.0 and OpenID Connect for your own clients: DPoP, pushed requests, CIBA, token exchange and MCP. 06 Sign-in: Passwords, magic links, email and phone codes, one tap, passkeys and 36 social providers. 07 Sessions &amp; 2FA: Cookie and JWT sessions with derived claims, and authenticator apps, codes or a passkey as the second step. 08 Teams and SSO: Organizations with members, roles, teams and invitations, and SAML or OIDC single sign-on per organization."></picture>

## Post-quantum signatures

Encrypted cookies, session and state tokens, password hashes and stored tokens already use 256-bit
symmetric keys, which known quantum algorithms don't break. Signatures are the exposed part: a token signed
with EdDSA, ECDSA or RSA could be forged by a large enough quantum computer.

The [JWT plugin](https://entroauth.com/docs/plugins/jwt) signs with **ML-DSA-65** ([RFC 9964](https://www.rfc-editor.org/rfc/rfc9964.html))
on every runtime whose Web Crypto has it: Node.js 24.7 and later, Deno 2.8.2 and later, and Cloudflare
Workers with `webcrypto_modern_algorithms`. That covers every token the plugin signs: session JWTs, the
JWT cookie cache when you turn it on, and the OAuth provider's ID tokens and access tokens. Where the runtime lacks ML-DSA, Bun
for one, it signs with EdDSA and says so in a start-up warning.

| | Post-quantum | How |
|---|---|---|
| JWTs and OAuth tokens | ML-DSA-65 for new keys | Default where the runtime supports it |
| OAuth client authentication | ML-DSA-44, -65 or -87 | Clients register AKP keys for `private_key_jwt` |
| Passkeys | ML-DSA-44 offered first | The authenticator chooses |
| Cookies, encrypted tokens, password hashes | 256-bit symmetric | Always |
| Traffic | Hybrid X25519MLKEM768 | Your host or proxy terminates TLS |

An ML-DSA-65 token is over 4 KB, and every service that verifies it needs a JOSE library with ML-DSA. A
deployment that already holds an EdDSA key keeps signing with it. To keep EdDSA on a new one, pin it:

```ts
jwt({ jwks: { keyPairConfig: { alg: "EdDSA" } } });
```

[The security reference](https://entroauth.com/docs/reference/security) and
[the 1.8 upgrade guide](https://entroauth.com/docs/guides/1-8-upgrade-guide)
cover verifiers, token size and moving an existing key. A site that signs with ML-DSA can show
[the post-quantum badge](https://entroauth.com/docs/reference/security#post-quantum-badge).

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/public/badges/pq-signatures-dark.svg"><img src="docs/public/badges/pq-signatures-light.svg" height="44" alt="Secured by Entro Auth: post-quantum signatures with ML-DSA (FIPS 204)."></picture>

## Hardened by default

Authentication fails at the seams: a session that outlives a password, a refresh token that keeps working
after it leaked, a second factor one sign-in path forgot to ask for. These are closed without configuration:

- **A password reset ends every session**, and with the OAuth provider it revokes the user's access and
  refresh tokens, `offline_access` grants included.
- **Provider tokens are encrypted at rest** with your secret. Tokens stored in plain text before are still
  read.
- **Sensitive actions need a fresh session.** Linking a provider, changing the email, and deleting a passkey
  or the account ask for a recent sign-in. A two-factor code checked while signed in renews it.
- **Two-factor holds on every path.** Passwords, magic links, emailed and phone codes, social and SSO
  providers and One Tap all stop at the second step, and signing in to a two-factor account doesn't link a
  new provider to it.
- **Revocation follows the grant.** Revoking a refresh token, replaying a rotated one, reusing an
  authorization code or deleting a consent revokes the whole grant.
- **Protocol inputs are checked strictly.** Repeated authorization parameters are refused, client
  assertions must name the issuer, discovered issuers must match, One Tap needs a server-issued nonce, and
  back-channel logout won't send a logout token to a host that resolves to a private address.
- **A phone number counts only once it's verified**, and only a verified number can reset a password.

18 security advisories each have a regression test that names them. The
[upgrade guide](https://entroauth.com/docs/guides/1-8-upgrade-guide) explains each change and what to do about it.

## Verified identity with OpsisID

[OpsisID](https://opsisid.com) connects your app to the EU's national eIDs. With
[`entro-auth-opsisid`](packages/opsisid), people sign in with their eID, and a signed-in user can be
verified for a stated purpose, such as anti-money-laundering checks before a payout or an age check. Every
result is kept in your database, and a reviewer's later decision arrives through OpsisID's signed webhook.

```ts
// lib/auth.ts
import { entroAuth } from "entro-auth";
import { genericOAuth } from "entro-auth/plugins";
import { opsisid, opsisidSignIn } from "@entro-auth/opsisid";

const credentials = {
  issuer: "https://opsisid.com",
  clientId: process.env.OPSISID_CLIENT_ID as string,
  clientSecret: process.env.OPSISID_API_KEY as string,
};

export const auth = entroAuth({
  plugins: [
    genericOAuth({ config: [opsisidSignIn(credentials)] }),
    opsisid({ ...credentials, webhookSecret: process.env.OPSISID_WEBHOOK_SECRET }),
  ],
});
```

```ts
// in the browser
await authClient.signIn.social({ provider: "opsisid", additionalParams: { country: "PL" } });

await authClient.opsisid.verify({
  purpose: "aml_cdd",
  country: "GR",
  callbackURL: "/account/verification",
});
```

Sign-in and verification use PKCE and pushed authorization requests. A verification names the signed-in
user, and its result is refused unless it comes back for that same user.

## Standards it speaks

As an identity provider, Entro Auth issues tokens to your own apps, partners and agents:

- **OAuth 2.0 and OpenID Connect** with DPoP-bound tokens (RFC 9449), pushed authorization requests
  (RFC 9126), token exchange (RFC 8693), revocation and introspection (RFC 7009, RFC 7662), and front- and
  back-channel logout.
- **CIBA**, for approving a sign-in on another device, and **Client ID Metadata Documents**, for clients
  identified by a URL.
- **MCP authorization**, so a Model Context Protocol server accepts tokens from your provider.
- **The Agent Auth Protocol**: agents register, ask for capabilities, are approved by a person, and call
  your API with short-lived signed JWTs. A client SDK and a CLI with an MCP server come with it.

It runs on Node.js 24.7 and later, Bun, Deno and Cloudflare Workers, stores data through Kysely, Drizzle
ORM v1 or CapyDB with row-level security, and connects to the Iris UI sign-in, account and organization
blocks without glue code.

## Everything else you need

Underneath sits a complete auth system: email and password, magic links, email and phone codes, one tap
and 36 social providers; cookie and JWT sessions with a cookie cache, multiple sessions per browser and
revocation; authenticator apps, sent codes, backup codes and passkeys as a second factor; organizations
with members, roles, teams and invitations; an admin API with impersonation and bans; API keys; rate
limiting; and SAML and OIDC single sign-on with provisioning and domain verification. Claims derived from
the session, such as a member's role in the active organization, travel in the cookie cache, so a proxy
reads them without a database query.

## Off by default

Some features stay off until you choose them, because they need setup, change what users see, or cost
something.

| Feature | Turn it on with |
|---|---|
| Email and password sign-in | `emailAndPassword.enabled` |
| Verified email before sign-in | `emailAndPassword.requireEmailVerification` |
| A verification email on each unverified sign-in | `emailVerification.sendOnSignIn` |
| Changing the account email | `user.changeEmail.enabled` |
| Deleting an account | `user.deleteUser.enabled` |
| A first password for an account without one | `emailAndPassword.allowSetPassword` |
| The session cookie cache | `session.cookieCache.enabled` |
| Rate limiting in development (on in production) | `rateLimit.enabled` |
| Hashed verification identifiers | `verification.storeIdentifier` |
| A JWT session cookie cache | `jwt({ sessionCookieCache: true })` |
| Pushed authorization requests, and requiring them | `oauthProvider({ pushedAuthorizationRequests })` |
| Requiring DPoP | `dpop_bound_access_tokens` on a client, `dpopBoundAccessTokensRequired` on a resource |
| Dynamic client registration | `oauthProvider({ allowDynamicClientRegistration })` |
| Revocable JWT access tokens | `oauthProvider({ revocableJwtAccessTokens })` |
| A passkey as the second factor | `passkey({ secondFactor: true })` |
| Every plugin: two-factor, organization, admin, passkey, SSO, OpsisID, agent auth and the rest | `plugins: [...]` |

These parts stay classical whatever you configure: SAML encrypted assertions use the RSA key transport
the identity provider chooses, a passkey is ML-DSA only when the authenticator picks it, and TLS belongs
to your host.

## Install

Node.js 24.7 or later, Bun, Deno or Cloudflare Workers.

```sh
npm install entro-auth @entro-auth/passkey
```

Set a secret of at least 32 characters (`openssl rand -base64 32`) and your app's address:

```sh
ENTRO_AUTH_SECRET=…
ENTRO_AUTH_URL=http://localhost:3000
```

**1 · Configure.** One instance, with the sign-in methods and plugins you want:

```ts
// lib/auth.ts
import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "entro-auth";
import { organization, twoFactor } from "entro-auth/plugins";
import { passkey } from "@entro-auth/passkey";

export const auth = entroAuth({
  database: new DatabaseSync("auth.db"),
  emailAndPassword: { enabled: true },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID as string,
      clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
    },
  },
  plugins: [twoFactor(), organization(), passkey({ secondFactor: true })],
});
```

**2 · Create the tables.** With the built-in Kysely adapter the CLI applies them; with Drizzle or your own
migrations, `generate` writes the schema instead.

```sh
npx @entro-auth/cli@latest migrate
```

**3 · Mount the handler.** Next.js shown; [the integration guides](https://entroauth.com/docs/integrations/next) cover Hono,
Express, Fastify, Elysia, SvelteKit, Nuxt, Astro, TanStack Start, Expo and more.

```ts
// app/api/auth/[...all]/route.ts
import { toNextJsHandler } from "entro-auth/next-js";
import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
```

**4 · Call it from the client.**

```ts
// lib/auth-client.ts
import { createAuthClient } from "entro-auth/react";
import {
  organizationClient,
  twoFactorClient,
} from "entro-auth/client/plugins";
import { passkeyClient } from "@entro-auth/passkey/client";

export const authClient = createAuthClient({
  plugins: [twoFactorClient(), organizationClient(), passkeyClient()],
});

export const { signIn, signUp, useSession } = authClient;
```

The [installation guide](https://entroauth.com/docs/installation) covers every database and framework, and
the [docs](https://entroauth.com/docs/introduction) cover each plugin.

## Packages

Each package is on npm under the name shown, and all of them are released together at one version.

| Package | What it is |
|---|---|
| **Core** | |
| [`entro-auth`](packages/entro-auth) | The server, the clients for React, Vue, Svelte, Solid and Lynx, and built-in plugins such as two-factor, organization, admin, magic link and email OTP |
| [`@entro-auth/core`](packages/core) | Shared types, the adapter factory, OAuth 2.0 helpers, 36 social providers and Web Crypto utilities |
| [`@entro-auth/cli`](packages/cli) | `init`, `generate`, `migrate`, `check`, `secret`, `upgrade`, `info` and `create-admin` |
| **Plugins** | |
| [`@entro-auth/passkey`](packages/passkey) | Passkeys for sign-in or as the second step, ML-DSA where the runtime verifies it |
| [`@entro-auth/dbsc`](packages/dbsc) | Device Bound Session Credentials: a copied session cookie stops working on another device |
| [`@entro-auth/api-key`](packages/api-key) | API keys with permissions, rate limits and expiry |
| [`@entro-auth/i18n`](packages/i18n) | Error messages in the user's language |
| [`@entro-auth/infra`](packages/infra) | The client of Entro Auth Infrastructure (hosted, in preview): audit events, Sentinel sign-in checks, e-mail and SMS |
| **Identity provider** | |
| [`@entro-auth/oauth-provider`](packages/oauth-provider) | OAuth 2.0 and OpenID Connect provider: DPoP, pushed requests, token exchange, ML-DSA client keys |
| [`@entro-auth/ciba`](packages/ciba) | Client-Initiated Backchannel Authentication |
| [`@entro-auth/cimd`](packages/cimd) | Client ID Metadata Documents |
| [`@entro-auth/mcp`](packages/mcp) | Authorization for Model Context Protocol servers |
| **Enterprise** | |
| [`@entro-auth/sso`](packages/sso) | SAML and OIDC single sign-on, provisioning and domain verification |
| [`@entro-auth/saml-idp`](packages/saml-idp) | SAML 2.0 identity provider: sign your users in to other applications |
| [`@entro-auth/scim`](packages/scim) | SCIM 2.0 provisioning of users and groups from an organization's directory |
| [`@entro-auth/scim-provisioning`](packages/scim-provisioning) | Outbound provisioning: create, update and deactivate your users in other applications over SCIM 2.0, Google Workspace, Entra ID and webhooks |
| [`@entro-auth/opsisid`](packages/opsisid) | Sign in with an EU eID and verify identities through OpsisID |
| **Agents** | |
| [`@entro-auth/agent-auth`](packages/agent-auth) | Agent Auth Protocol server: agent identity, capabilities and approvals |
| [`@entro-auth/agent`](packages/agent) | The client SDK an agent uses, with tool definitions for LLMs |
| [`@entro-auth/agent-cli`](packages/agent-cli) | `entro-auth-agent`: connect agents and run capabilities from a terminal or an MCP client |
| **Databases** | |
| [`@entro-auth/kysely-adapter`](packages/kysely-adapter) | Built in: PostgreSQL, MySQL, SQLite, MSSQL, Cloudflare D1, Bun and Node SQLite |
| [`@entro-auth/drizzle-adapter`](packages/drizzle-adapter) | Drizzle ORM v1 with Relations v2 |
| [`@entro-auth/capydb`](packages/capydb) | CapyDB with row-level security, and K/V secondary storage |
| [`@entro-auth/memory-adapter`](packages/memory-adapter) | In memory, for tests and prototypes |
| **Frameworks and UI** | |
| [`@entro-auth/expo`](packages/expo) | Expo and React Native |
| [`@entro-auth/tanstack-start`](packages/tanstack-start) | TanStack Start: the auth route, and a session token for another API |
| [`@entro-auth/cloudflare`](packages/cloudflare) | Cloudflare Workers: one instance per request, and the client address Cloudflare reports |
| [`@entro-auth/iris`](packages/iris) | Handlers that run the Iris UI sign-in, account and organization blocks |
| **Foundation** | |
| [`@entro-auth/call`](packages/call) | Typed endpoints, middleware, router and cookies |
| [`@entro-auth/fetch`](packages/fetch) | The typed fetch client under every Entro Auth client |
| [`@entro-auth/test-utils`](packages/test-utils) | Test suites for writing a database adapter |

## How it's built

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/layers-dark.svg"><img src=".github/readme/layers-light.svg" width="100%" alt="Three layers. Your App, Clients and UI: React, Vue, Svelte, Solid, Lynx, Expo, TanStack Start, Next.js, Iris UI blocks, Cloudflare Workers. Entro Auth, Plugins on one core: organization, two-factor, passkey, oauth-provider, sso, agent-auth, api-key, jwt, admin, magic-link, email-otp, + 20 more. Foundation, Router, client, crypto, storage: entro-auth-call, entro-auth-fetch, Web Crypto, Kysely, Drizzle v1, CapyDB, memory, Valkey / Redis."></picture>

<table>
<tr>
<td width="50%" valign="top"><b>Runs where your code runs</b><br>Node.js, Bun, Deno and Cloudflare Workers, on Web Crypto and the Fetch API. Node-only code, such as the CLI and the Node adapter, stays out of the library's path.</td>
<td width="50%" valign="top"><b>Your database is the record</b><br>Users, sessions and keys live in your tables, created by the CLI. A Valkey or Redis secondary store is optional.</td>
</tr>
<tr>
<td valign="top"><b>Plugins, not patches</b><br>A plugin adds endpoints, schema, hooks and client methods. The core stays small, and you install only what you use.</td>
<td valign="top"><b>Typed end to end</b><br>Endpoints are typed by <code>entro-auth-call</code> and the client by <code>entro-auth-fetch</code>, both in this repository and released with the rest.</td>
</tr>
</table>

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/stats-dark.svg"><img src=".github/readme/stats-light.svg" width="100%" alt="Measured December 2026: 206,268 lines of TypeScript, 11,723 passing tests, 18 regression-tested advisories, 26 packages released at one version. MIT licensed."></picture>

Upgrading from 1.8, where the packages had other names: [the 1.9 upgrade guide](https://entroauth.com/docs/guides/1-9-upgrade-guide). From 1.7: [the 1.8 upgrade guide](https://entroauth.com/docs/guides/1-8-upgrade-guide). Moving from
another provider: guides for [Clerk](https://entroauth.com/docs/guides/clerk-migration-guide),
[Auth0](https://entroauth.com/docs/guides/auth0-migration-guide),
[Supabase](https://entroauth.com/docs/guides/supabase-migration-guide),
[WorkOS](https://entroauth.com/docs/guides/workos-migration-guide) and
[Auth.js](https://entroauth.com/docs/guides/next-auth-migration-guide).

## Develop

```sh
pnpm install
docker compose up -d        # PostgreSQL, MySQL, MSSQL and Valkey for the adapter tests
pnpm build && pnpm typecheck
pnpm lint                   # oxlint; pnpm format runs oxfmt
pnpm vitest run packages/passkey
```

[CONTRIBUTING.md](CONTRIBUTING.md) covers changesets, branches and the release steps. The mark, the
README images, the badges and the icons are drawn by `uv run scripts/readme-art.py`; the brand kit (mark,
wordmark lockups, avatar and social preview) is in [docs/public/brand](docs/public/brand). Report a
vulnerability through [a security advisory](https://github.com/entro314-labs/entro-auth/security/advisories/new),
not an issue.

<br>

<div align="center">
<img src="docs/public/favicon/icon.svg" width="44" alt="Entro Auth">
<br>
<sub>MIT · <a href="LICENSE.md">LICENSE.md</a> · <a href="CHANGELOG.md">CHANGELOG.md</a> · <a href="RELEASES.md">RELEASES.md</a></sub>
</div>
