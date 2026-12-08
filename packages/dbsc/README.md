# Entro Auth DBSC Plugin

Binds Entro Auth sessions to the device that signed in, using Device Bound Session Credentials. A session cookie copied to another machine stops working there.

## Installation

```bash
pnpm add @entro314labs/entro-auth @entro314labs/entro-auth-dbsc
```

## Usage

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { dbsc } from "@entro314labs/entro-auth-dbsc";

export const auth = entroAuth({
	plugins: [dbsc()],
});
```

Then migrate your database to add the `session.dbscPublicKey` field: run `npx @entro314labs/entro-auth-cli@latest migrate` with the built-in database adapter, or `npx @entro314labs/entro-auth-cli@latest generate` and your ORM's migration with Prisma or Drizzle.

As of December 2026, Chrome on Windows and macOS binds sessions; browsers that do not implement the protocol keep ordinary sessions. See the [documentation](https://auth.entro314.com/docs/plugins/dbsc) for browser support, deployment requirements, and limits.
