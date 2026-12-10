<div align="center">

  <picture><source media="(prefers-color-scheme: dark)" srcset="https://auth.entro314.com/brand/entro-auth-dark.svg"><img src="https://auth.entro314.com/brand/entro-auth-light.svg" height="64" alt="Entro Auth"></picture>

  <p><b>Auth for people and agents.</b></p>

  [![npm](https://img.shields.io/npm/dm/@entro314labs/entro-auth?style=flat&colorA=000000&colorB=000000)](https://npm.chart.dev/@entro314labs/entro-auth?primary=neutral&gray=neutral&theme=dark)
  [![npm version](https://img.shields.io/npm/v/@entro314labs/entro-auth.svg?style=flat&colorA=000000&colorB=000000)](https://www.npmjs.com/package/@entro314labs/entro-auth)

  <p>
    <a href="https://auth.entro314.com">Website</a>
    ·
    <a href="https://auth.entro314.com/docs">Docs</a>
    ·
    <a href="https://github.com/entro314-labs/entro-auth">GitHub</a>
    ·
    <a href="https://github.com/entro314-labs/entro-auth/issues">Issues</a>
  </p>
</div>

## Entro Auth

Entro Auth is an authentication framework for TypeScript that runs inside your app, against your own database. It is a fork of [Better Auth](https://github.com/better-auth/better-auth). One `entroAuth()` call gives you sign-in and sessions; plugins add two-factor, passkeys, organizations, an OAuth and OpenID Connect provider, single sign-on and more. It runs on Node.js 24.7.0 or later, Bun, Deno and Cloudflare Workers.

It's built to be safe when you change nothing. A password reset signs out every device and revokes OAuth grants. Provider tokens are encrypted at rest with your secret. A JWT plugin started today creates ML-DSA-65 keys (RFC 9964) where the runtime's Web Crypto supports them, and falls back to EdDSA elsewhere.


### Why Entro Auth?

- **Compared with Better Auth:** the router, fetch client and utilities that Better Auth takes from `better-call`, `@better-fetch/fetch` and `@better-auth/utils` live in this repository and are released at the same version as every other package.
- **Foundations and release checks:** an adapter for Drizzle ORM v1 with Relations v2, a CapyDB adapter with row-level security, and ML-DSA post-quantum signatures for JWTs and passkeys on runtimes whose Web Crypto supports them. Before each release, the packed packages are installed outside the repository and an application's auth instance is type-checked against them.
- **Compared with hosted providers:** users, sessions and accounts stay in your database, and there is no per-user billing.

## Getting started

Node.js 24.7 or later, Bun, Deno or Cloudflare Workers.

```bash
npm install @entro314labs/entro-auth @entro314labs/entro-auth-passkey
```

Set a secret of at least 32 characters (`openssl rand -base64 32`) and the base URL of your app:

```txt
ENTRO_AUTH_SECRET=
ENTRO_AUTH_URL=http://localhost:3000
```

Create the auth instance. This one uses the SQLite module built into Node.js:

```ts
// lib/auth.ts
import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "@entro314labs/entro-auth";
import { passkey } from "@entro314labs/entro-auth-passkey";

export const auth = entroAuth({
  database: new DatabaseSync("database.sqlite"),
  emailAndPassword: { enabled: true },
  plugins: [passkey()],
});
```

Create the tables:

```bash
npx @entro314labs/entro-auth-cli@latest migrate
```

Mount the handler. Next.js App Router shown; the [installation guide](https://auth.entro314.com/docs/installation) covers the other frameworks:

```ts
// app/api/auth/[...all]/route.ts
import { toNextJsHandler } from "@entro314labs/entro-auth/next-js";
import { auth } from "@/lib/auth";

export const { POST, GET } = toNextJsHandler(auth);
```

Create the client:

```ts
// lib/auth-client.ts
import { createAuthClient } from "@entro314labs/entro-auth/react";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";

export const authClient = createAuthClient({
  plugins: [passkeyClient()],
});
```

## Documentation

- [Installation](https://auth.entro314.com/docs/installation)
- [Basic usage](https://auth.entro314.com/docs/basic-usage)
- [Passkey plugin](https://auth.entro314.com/docs/plugins/passkey)
- [Drizzle adapter](https://auth.entro314.com/docs/adapters/drizzle) and [CapyDB adapter](https://auth.entro314.com/docs/adapters/capydb)
- [Security reference](https://auth.entro314.com/docs/reference/security)
- [Upgrading to 1.8](https://auth.entro314.com/docs/guides/1-8-upgrade-guide)

## Contributing and security

Entro Auth is MIT licensed ([LICENSE.md](https://github.com/entro314-labs/entro-auth/blob/main/LICENSE.md)). See [CONTRIBUTING.md](https://github.com/entro314-labs/entro-auth/blob/main/CONTRIBUTING.md) to contribute and [CHANGELOG.md](https://github.com/entro314-labs/entro-auth/blob/main/CHANGELOG.md) for what differs from upstream. Report a vulnerability through [GitHub Security Advisories](https://github.com/entro314-labs/entro-auth/security/advisories/new), not an issue.
