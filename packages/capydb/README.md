# Entro Auth CapyDB Adapter

Database adapter and K/V storage for running [Entro Auth](../../README.md) on [CapyDB](https://capydb.dev).

It is the Entro Auth Drizzle adapter on a `@capydb/drizzle` client, plus what a CapyDB cell needs: every auth query can run inside a transaction that carries a row-level-security context, and reads are retried when a scale-to-zero pause cut the connection.

## Installation

```bash
# the database adapter
pnpm add @entro314labs/entro-auth-capydb @capydb/drizzle drizzle-orm@rc postgres
# the K/V storage (`@entro314labs/entro-auth-capydb/kv`), with or without the adapter
pnpm add @entro314labs/entro-auth-capydb @capydb/kv @upstash/redis
```

The two are separate entry points and neither needs the other's packages.

## Usage

```ts
import { createDb } from "@capydb/drizzle";
import { capydbAdapter } from "@entro314labs/entro-auth-capydb";
import { entroAuth } from "@entro314labs/entro-auth";
import * as schema from "./auth-schema";

const db = createDb({ relations: schema.authRelations });

export const auth = entroAuth({
  database: capydbAdapter(db, {
    schema,
    // Only when the auth tables have row-level security enabled.
    rls: { claims: { app_role: "system" } },
  }),
});
```

Generate `auth-schema.ts` with `npx @entro314labs/entro-auth-cli@latest generate`.

See [the adapter docs](../../docs/content/docs/adapters/capydb.mdx) for row-level security, K/V storage and the rules that follow from the transaction pooler.

## License

MIT
