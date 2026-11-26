# Route handlers per framework

Every snippet below is taken from `docs/content/docs/integrations/*.mdx` or `docs/content/docs/guides/cloudflare.mdx` in the Entro Auth repository, and mounts `auth.handler` on the default `basePath`, `/api/auth`. Change the import path of `auth` to where your file is. If you set another `basePath`, the route must match it.

After mounting, `GET /api/auth/ok` must answer `{"ok":true}`.

## Next.js
Source: `docs/content/docs/integrations/next.mdx`.

App Router, file `app/api/auth/[...all]/route.ts`:
```ts
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "@entro314labs/entro-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

Pages Router, file `pages/api/auth/[...all].ts`:
```ts
import { toNodeHandler } from "@entro314labs/entro-auth/node";
import { auth } from "@/lib/auth";

export const config = { api: { bodyParser: false } };
export default toNodeHandler(auth.handler);
```

- Client: `createAuthClient` from `@entro314labs/entro-auth/react`.
- Server components and actions: `await auth.api.getSession({ headers: await headers() })` with `headers` from `next/headers`.
- Server actions that sign in or out: add `nextCookies()` from `@entro314labs/entro-auth/next-js` as the last plugin.
- Server components cannot set cookies, so the cookie cache is refreshed only through a server action or route handler.
- Route protection:
  - Next.js 16 uses `proxy.ts` with a `proxy` function, where a full check with `auth.api.getSession` works.
  - Next.js 15.2 to 15.x can do the full check in `middleware.ts` with `runtime: "nodejs"` in its `config`. Before 16 that runtime is experimental.
  - On the edge runtime (13 to 15.1), use only the cookie check, then check the session again in the page.

Cookie check in Next.js 16 (`proxy.ts`):
```ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "@entro314labs/entro-auth/cookies";

export async function proxy(request: NextRequest) {
  // Presence check only: a forged cookie passes. Check the session in the page as well.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard"] };
```
Before Next.js 16, use the same code in `middleware.ts` with the function named `middleware`.

## TanStack Start
Source: `docs/content/docs/integrations/tanstack.mdx`.

File `src/routes/api/auth/$.ts`:
```ts
import { auth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        return await auth.handler(request);
      },
      POST: async ({ request }: { request: Request }) => {
        return await auth.handler(request);
      },
    },
  },
});
```

- Server functions that set cookies: add `tanstackStartCookies()` as the last plugin. Import it from `@entro314labs/entro-auth/tanstack-start` (React) or `@entro314labs/entro-auth/tanstack-start/solid` (Solid).
- Protection:
  - Write a `createServerFn` that calls `auth.api.getSession({ headers: getRequestHeaders() })`, with `getRequestHeaders` from `@tanstack/react-start/server`.
  - Call it in `beforeLoad` and `throw redirect({ to: "/login" })` when it returns `null`.
  - A pathless layout route (`_protected.tsx`) covers several routes.
- One auth instance per request (Cloudflare Workers): `authHandlers(withAuth)` from `@entro314labs/entro-auth-tanstack-start/server` gives the route handlers.

## SvelteKit
Source: `docs/content/docs/integrations/svelte-kit.mdx`.

File `src/hooks.server.ts`, with SvelteKit 3 imports:
```ts
import type { Handle } from "@sveltejs/kit";
import { auth } from "#lib/auth.js";
import { svelteKitHandler } from "@entro314labs/entro-auth/svelte-kit";
import { building } from "$app/env";

export const handle: Handle = async ({ event, resolve }) => {
  const session = await auth.api.getSession({ headers: event.request.headers });
  if (session) {
    event.locals.session = session.session;
    event.locals.user = session.user;
  }
  return svelteKitHandler({ event, resolve, auth, building });
};
```

- On SvelteKit 2, import from `$lib/auth` and take `building` from `$app/environment`. For the CLI to resolve `$lib`, run `svelte-kit sync` first.
- `svelteKitHandler` does not fill `event.locals`. The `getSession` call above does that. Declare `session` and `user` on `App.Locals` in `src/app.d.ts`.
- Server actions that set cookies: add `sveltekitCookies(getRequestEvent)` as the last plugin, with `getRequestEvent` from `$app/server` (SvelteKit 2.20 or later).
- Client: `createAuthClient` from `@entro314labs/entro-auth/svelte`.

## Nuxt
Source: `docs/content/docs/integrations/nuxt.mdx`.

File `server/api/auth/[...all].ts`:
```ts
import { auth } from "~~/lib/auth";

export default defineEventHandler((event) => {
  return auth.handler(toWebRequest(event));
});
```

- Client: `createAuthClient` from `@entro314labs/entro-auth/vue`. In a page, `await authClient.useSession(useFetch)` loads the session during SSR with the incoming cookies.
- Pages: a route middleware (`app/middleware/auth.ts`) that reads `useSession(useFetch)` and does `return navigateTo("/login")`. The `return` is required.
- Server routes: `await auth.api.getSession({ headers: event.headers })`, then `throw createError({ statusCode: 401 })` when it is `null`.
- Other client calls during SSR do not forward cookies. Call them on the client, or build a request-scoped client with `useRequestHeaders(["cookie"])`.

## Hono
Source: `docs/content/docs/integrations/hono.mdx`.

```ts
import { Hono } from "hono";
import { auth } from "./auth";

const app = new Hono();

app.all("/api/auth/*", (c) => auth.handler(c.req.raw));

export default app;
```

- Register the auth route before any catch-all route.
- With `new Hono().basePath("/api")`, mount it at `/auth/*`.
- Cross-origin frontend: register `cors({ origin, credentials: true })` from `hono/cors` on `/api/auth/*` **before** the auth route, and put the same origin in `trustedOrigins`.
- Session in routes: a `createMiddleware` that calls `auth.api.getSession({ headers: c.req.raw.headers })` and stores the result with `c.set("session", session)`.

## Express
Source: `docs/content/docs/integrations/express.mdx`. Node only, and the project must be ESM.

```ts
import express from "express";
import { toNodeHandler } from "@entro314labs/entro-auth/node";
import { auth } from "./auth";

const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth)); // Express 5
// app.all("/api/auth/*", toNodeHandler(auth));   // Express 4

// Body parsers go after the auth handler.
app.use(express.json());

app.listen(3005);
```

- Session in routes: `await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`, with `fromNodeHeaders` from `@entro314labs/entro-auth/node`.
- Cross-origin frontend: the `cors` middleware with `credentials: true` and an explicit origin, plus the same origin in `trustedOrigins`.

## Expo
Source: `docs/content/docs/integrations/expo.mdx`.

Server, with Expo API routes, file `app/api/auth/[...auth]+api.ts`:
```ts
import { auth } from "@/lib/auth";

const handler = auth.handler;
export { handler as GET, handler as POST };
```

- Install `@entro314labs/entro-auth` and `@entro314labs/entro-auth-expo` in the server and in the app. In the app, also install `expo-secure-store` and `expo-network`. For social sign-in, add `expo-linking`, `expo-web-browser` and `expo-constants`.
- Server plugin and the app scheme:
```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { expo } from "@entro314labs/entro-auth-expo";

export const auth = entroAuth({
  plugins: [expo()],
  trustedOrigins: ["myapp://"],
  emailAndPassword: { enabled: true },
});
```
- Client in the app:
```ts
import { createAuthClient } from "@entro314labs/entro-auth/react";
import { expoClient } from "@entro314labs/entro-auth-expo/client";
import * as SecureStore from "expo-secure-store";

export const authClient = createAuthClient({
  baseURL: "http://localhost:8081",
  plugins: [expoClient({ scheme: "myapp", storagePrefix: "myapp", storage: SecureStore })],
});
```
- `scheme` must match `expo.scheme` in `app.json`.
- `exp://` patterns in `trustedOrigins` are for development only.
- On native, `signIn.social` does not navigate. Navigate yourself when it resolves.
- Calls to your own API: send `await authClient.getCookie()` as the `Cookie` header with `credentials: "omit"`. With the bearer plugin, send `await authClient.getBearerToken()` instead.

## Cloudflare Workers
Source: `docs/content/docs/guides/cloudflare.mdx` and the `cloudflare-workers` tab of `docs/content/docs/installation.mdx`.

```ts
import { auth } from "./auth";

export default {
  async fetch(request: Request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/auth")) {
      return auth.handler(request);
    }
    return new Response("Not found", { status: 404 });
  },
};
```

- **Node.js compatibility**: it is on by default from compatibility date `2026-08-04`. For an earlier date, add `"compatibility_flags": ["nodejs_compat"]` to `wrangler.jsonc`.
- **Secret**: `npx wrangler secret put ENTRO_AUTH_SECRET`, with local values in `.dev.vars` or `.env`. From compatibility date `2025-04-01`, secrets appear in `process.env`. Before that, pass `secret: env.ENTRO_AUTH_SECRET` with `env` from `cloudflare:workers`.
- **Client IP**: add `cloudflare()` from `@entro314labs/entro-auth-cloudflare`, so rate limiting reads `CF-Connecting-IP`. Without it, every visitor shares one bucket. Use it only behind Cloudflare.
- **Database connections**: a module-scope instance on a socket client (`postgres`, a `pg` or `mysql2` pool, also through Hyperdrive) fails once two requests overlap. Use an HTTP driver at module scope, or one instance per request:
```ts
import { createDb } from "@capydb/drizzle";
import { entroAuth } from "@entro314labs/entro-auth/minimal";
import type { CapydbDatabase } from "@entro314labs/entro-auth-capydb";
import { capydbAdapter } from "@entro314labs/entro-auth-capydb";
import { cloudflare, perRequest } from "@entro314labs/entro-auth-cloudflare";
import * as schema from "./auth-schema";

export const build = (db: CapydbDatabase) =>
  entroAuth({ database: capydbAdapter(db, { schema }), plugins: [cloudflare()] });

export const withAuth = perRequest({
  open: () => createDb({ relations: schema.authRelations }),
  build,
  close: (db) => db.$client.end({ timeout: 5 }),
});

// In the fetch handler:
// return withAuth((auth) => auth.handler(request));
```
- **The CLI and `perRequest`**: the CLI needs an exported `auth`. Give it an `auth.cli.ts` that calls `build` on a client that never connects, and pass `--config auth.cli.ts` to `generate`.
- **Rate limiting**: a Worker keeps no memory between requests, so set `rateLimit: { enabled: true, storage: "database" }` and run the schema step for its table.
- **Cost per request**:
  - Turn on `session.cookieCache` to keep `/get-session` off the database.
  - With the JWT plugin, set `disableSettingJwtHeader: true` unless you read that header.
- **Hono on Workers**: use the Hono snippet above with `export default app`, plus the points in this section.
