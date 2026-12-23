# Entro Auth on Cloudflare

What [Entro Auth](../../README.md) needs code for on Cloudflare Workers.

- `perRequest` gives every request its own database connection and auth instance. A Worker may not use a socket another request opened, so a client created once, at module level, fails as soon as two requests overlap. The schema check runs until it passes once, not for every instance, so use one `perRequest` for each database.
- `cloudflare()` is a plugin that reads the visitor's address from `CF-Connecting-IP`. Without an address the rate limit counts all visitors together.

```bash
pnpm add @entro-auth/cloudflare
```

```ts
import { createDb } from "@capydb/drizzle";
import { entroAuth } from "entro-auth/minimal";
import { capydbAdapter } from "@entro-auth/capydb";
import { cloudflare, perRequest } from "@entro-auth/cloudflare";
import * as schema from "./auth-schema";

export const withAuth = perRequest({
  open: () => createDb({ relations: schema.authRelations }),
  build: (db) =>
    entroAuth({
      database: capydbAdapter(db, { schema }),
      plugins: [cloudflare()],
    }),
  close: (db) => db.$client.end({ timeout: 5 }),
});

// In the route:
const response = await withAuth((auth) => auth.handler(request));
```

Any driver works: `open` returns its client and `close` ends it. The guide in `docs/content/docs/guides/cloudflare.mdx` covers what a request costs and how to keep page views away from the database.

## License

MIT
