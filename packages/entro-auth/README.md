<div align="center">
  [![npm](https://img.shields.io/npm/dm/@entro314labs/entro-auth?style=flat&colorA=000000&colorB=000000)](https://npm.chart.dev/@entro314labs/entro-auth?primary=neutral&gray=neutral&theme=dark)
  [![npm version](https://img.shields.io/npm/v/@entro314labs/entro-auth.svg?style=flat&colorA=000000&colorB=000000)](https://www.npmjs.com/package/@entro314labs/entro-auth)

  <p>
    <a href="https://auth.entro314.com">Website</a>
    ·
    <a href="https://auth.entro314.com/docs/introduction">Docs</a>
    ·
    <a href="https://github.com/entro314-labs/entro-auth/releases">Releases</a>
    ·
    <a href="https://github.com/entro314-labs/entro-auth/issues">Issues</a>
  </p>
</div>

## Entro Auth

Entro Auth is authentication that runs inside your TypeScript app, against your own database. One `entroAuth()` call gives you sign-in and sessions; plugins add two-factor, passkeys, organizations, an OAuth and OpenID Connect provider, enterprise SSO, verified EU identity and auth for AI agents. The options you pass on the server shape the client's methods and types.

It's built to be safe when you change nothing. A password reset signs out every device and revokes OAuth grants. Provider tokens are encrypted at rest with your secret. A JWT plugin started today creates ML-DSA-65 keys (RFC 9964) where the runtime's Web Crypto supports them, and falls back to EdDSA elsewhere.

### What it covers

- **Post-quantum signatures** — ML-DSA-65 by default for new JWT keys, ML-DSA client assertions (`AKP`) in the OAuth provider, and ML-DSA-44 offered first for passkeys.
- **Hardened by default** — Encrypted provider tokens at rest, password reset revoking sessions and grants, universal two-factor across every sign-in method, and fresh-session checks on sensitive routes.
- **Verified EU identity** — National eID sign-in and KYC/AML verification through [OpsisID](https://auth.entro314.com/docs/plugins/opsisid) over PKCE and pushed authorization requests.
- **Agent auth and MCP** — Agent Auth Protocol server, SDK and CLI with capability grants and approvals, plus MCP server authorization.
- **Identity provider** — OAuth 2.1 and OpenID Connect with DPoP, pushed authorization requests, CIBA, Client ID Metadata Documents and token exchange.
- **Sign-in and UI** — Passwords, magic links, email and phone codes, One Tap, passkeys, 36 social providers, and typed handlers for [Iris UI](https://auth.entro314.com/docs/integrations/iris-ui) blocks.
- **Sessions and two-factor** — Cookie and JWT sessions with derived claims in the cookie cache, plus authenticator apps, sent codes, backup codes and passkeys as a second step.
- **Organizations and SSO** — Members, roles, teams and invitations with access control, plus SAML 2.0 and OIDC single sign-on per organization.

## Getting Started

Node.js 24.7 or later, Bun, Deno or Cloudflare Workers.

```bash
npm install @entro314labs/entro-auth @entro314labs/entro-auth-passkey
```

```ts
// lib/auth.ts
import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "@entro314labs/entro-auth";
import { organization, twoFactor } from "@entro314labs/entro-auth/plugins";
import { passkey } from "@entro314labs/entro-auth-passkey";

export const auth = entroAuth({
  database: new DatabaseSync("auth.db"),
  emailAndPassword: { enabled: true },
  plugins: [twoFactor(), organization(), passkey({ secondFactor: true })],
});
```

```ts
// lib/auth-client.ts
import { createAuthClient } from "@entro314labs/entro-auth/react";
import {
  organizationClient,
  twoFactorClient,
} from "@entro314labs/entro-auth/client/plugins";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";

export const authClient = createAuthClient({
  plugins: [twoFactorClient(), organizationClient(), passkeyClient()],
});

export const { signIn, signUp, useSession } = authClient;
```

Read the [Installation Guide](https://auth.entro314.com/docs/installation) for every database adapter and framework integration, or view the [source repository](https://github.com/entro314-labs/entro-auth).
