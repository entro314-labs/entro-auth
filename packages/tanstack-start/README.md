# Entro Auth for TanStack Start

Two things a [TanStack Start](https://tanstack.com/start) app needs beyond the cookie plugin in `@entro314labs/entro-auth/tanstack-start`:

- `authHandlers` (`/server`): the handlers of the auth route, for a server that builds its auth instance per request as well as for one that has a single instance.
- `sessionToken` (`/server`) and `tokenStore` (`/client`): a session token (the `jwt` plugin) for calling another API, kept between the browser and the server so that rendering a page signs none.

```bash
pnpm add @entro314labs/entro-auth-tanstack-start
```

Needs `@tanstack/react-start` 1.132 or later, the first version with `getRequest`.

```ts
// src/routes/api/auth/$.ts
import { authHandlers } from "@entro314labs/entro-auth-tanstack-start/server";

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: authHandlers(withAuth) },
});
```

```ts
// src/lib/session-token.ts
import { tokenStore } from "@entro314labs/entro-auth-tanstack-start/client";
import { sessionToken } from "@entro314labs/entro-auth-tanstack-start/server";
import { createIsomorphicFn } from "@tanstack/react-start";

export const tokens = tokenStore(authClient);
const serverToken = sessionToken(withAuth);

export const getSessionToken = createIsomorphicFn()
  .server(() => serverToken())
  .client(() => tokens.get());
```

`withAuth` runs work with an auth instance: `(run) => run(auth)` for a single instance, or what `perRequest` from `@entro314labs/entro-auth-cloudflare` returns. The page `docs/content/docs/integrations/tanstack.mdx` has the rest.

## License

MIT
