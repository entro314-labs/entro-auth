# Rate limiting and the client IP address

Source: `docs/content/docs/concepts/rate-limit.mdx`, `docs/content/docs/guides/cloudflare.mdx`, `packages/entro-auth/src/api/rate-limiter/index.ts`.

## Defaults

- `rateLimit.enabled`: `true` when `NODE_ENV` is `production`, `false` otherwise. `getTestInstance()` sets it to `false`.
- `window: 10` seconds, `max: 100` requests, counted per client IP and path.
- Built-in stricter rules (`getDefaultSpecialRules`):
  - Paths starting with `/sign-in`, `/sign-up`, `/change-password`, `/change-email`, and `/renew-session`: 3 per 10 seconds.
  - `/request-password-reset`, `/send-verification-email`, paths starting with `/forget-password`, `/email-otp/send-verification-otp`, `/email-otp/request-password-reset`: 3 per 60 seconds.
- Plugins add their own. The two-factor plugin limits its routes to 3 per 10 seconds. The email OTP plugin limits its send, check, sign-in, renew-session and reset routes to 3 per 60 seconds (`rateLimit` option of `emailOTP`).
- `auth.api` calls from your server are never limited. Only requests through `auth.handler` are.
- A refused request gets HTTP 429 and an `X-Retry-After` header in seconds.

## Custom rules

```ts
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({
	rateLimit: {
		window: 60,
		max: 100,
		customRules: {
			"/sign-in/email": { window: 10, max: 3 },
			"/two-factor/*": async () => ({ window: 10, max: 3 }),
			"/get-session": false,
		},
	},
});
```

`false` (or a function that returns `false`) turns the limit off for that path. Turn it off only for cheap read paths such as `/get-session`, never for sign-in or code checks.

## Storage

The default is memory: each instance counts alone, and a serverless function forgets between requests.

1. `storage: "database"` with the `rateLimit` table (`modelName` changes its name). Create it with `npx @entro314labs/entro-auth-cli@latest migrate` (built-in Kysely adapter) or `generate` then your ORM's migration. Set `enabled: true` once outside production to see that the table exists, or the missing table shows up only after the deploy.
2. `storage: "secondary-storage"` when `secondaryStorage` is configured.
3. `customStorage: { consume(key, rule) }`. It must check and increment in one atomic operation and return `{ allowed, retryAfter }`. Separate `get` and `set` are no longer accepted, because concurrent requests could pass on the same stale count.

Workers KV cannot serve as secondary storage: it is eventually consistent and has no atomic operations.

## The client IP address

The address is read from `X-Forwarded-For` by default. Clients can send that header, so pick the setup that matches how requests reach you:

| How requests arrive | Set |
| --- | --- |
| A proxy writes the client address into its own header and replaces any client value | `advanced.ipAddress.ipAddressHeaders: ["<that-header>"]` with only that header |
| Proxies append to `X-Forwarded-For` | `advanced.ipAddress.trustedProxies` with the proxies' exact addresses or CIDR ranges |
| Clients connect directly | A header your own server code sets on every request, listed in `ipAddressHeaders`. `ipAddressHeaders: []` puts every client on one counter |

- Make sure clients can reach the server only through the proxy.
- `trustedProxies` is read right to left. Don't list a range that also holds clients.
- A request with no usable address (for example several `X-Forwarded-For` entries and no `trustedProxies`) shares one counter per path, and a warning is logged once. In development and test, `127.0.0.1` is used.
- IPv6 addresses are normalized and limited per `/64` by default. `ipv6Subnet` changes the prefix. IPv4-mapped IPv6 addresses count as IPv4.
- `disableIpTracking: true` turns the rate limiter off for every HTTP request and stops storing the address on new sessions.

Example for a Node (Express) server where clients connect directly, from `docs/content/docs/concepts/rate-limit.mdx`. On other runtimes, set the header the same way before calling `auth.handler`:

```ts
import express from "express";
import { toNodeHandler } from "@entro314labs/entro-auth/node";
import { auth } from "./auth";

const app = express();
const authHandler = toNodeHandler(auth);

// Express v4 route. For Express v5, use "/api/auth/*splat".
app.all("/api/auth/*", (req, res) => {
	// Replace whatever the client sent. Also set ipAddressHeaders: ["x-client-ip"].
	req.headers["x-client-ip"] = req.socket.remoteAddress ?? "";
	return authHandler(req, res);
});
```

## Cloudflare

Requests to a Worker carry no client address in `X-Forwarded-For`. Without configuration every visitor shares one counter, so three wrong passwords from one person lock everyone out of sign-in for the window. Cloudflare sets `CF-Connecting-IP` and overwrites any client value:

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { cloudflare } from "@entro314labs/entro-auth-cloudflare";

export const auth = entroAuth({
	rateLimit: {
		enabled: true,
		storage: "database",
		customRules: { "/get-session": false },
	},
	plugins: [cloudflare()],
});
```

- `cloudflare()` sets `advanced.ipAddress.ipAddressHeaders` to `["cf-connecting-ip"]` unless you set it yourself.
- Use it only where Cloudflare is in front of the server. Anywhere else a client sends the header and picks its own counter.
- A Worker keeps no memory between requests: use `"database"` or a secondary storage.

## Client handling

```ts
import { createAuthClient } from "@entro314labs/entro-auth/client";

export const authClient = createAuthClient({
	fetchOptions: {
		onError: async ({ response }) => {
			if (response.status === 429) {
				const retryAfter = response.headers.get("X-Retry-After");
				// show "try again in retryAfter seconds"
			}
		},
	},
});
```

## Testing

Use `getTestInstance({ rateLimit: { enabled: true } })`. Send `max + 1` requests to the same path and assert a 429 with an `x-retry-after` header. Also assert that the first `max` were not refused, so the test shows the limit and not a broken route. `packages/entro-auth/src/api/rate-limiter/rate-limiter.test.ts` follows this pattern.
