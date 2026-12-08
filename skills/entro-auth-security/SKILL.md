---
name: entro-auth-security
description: Harden an Entro Auth (@entro314labs/entro-auth) deployment for production. Covers the secret and its rotation, baseURL, trustedOrigins and the origin and CSRF checks (off under NODE_ENV=test), cookie attributes and cross-subdomain cookies, session expiry, freshAge and the endpoints that need a fresh session, renewing a session (step-up), rate limiting with its storage and client IP header (cloudflare() plugin), encrypted OAuth tokens, account linking and provider sign-up rules, server-only endpoints, and OpenTelemetry instrumentation. Use when the user asks to secure, harden or audit an Entro Auth setup, prepares a production deploy, or mentions ENTRO_AUTH_SECRET, trustedOrigins, INVALID_ORIGIN, CSRF, useSecureCookies, crossSubDomainCookies, SESSION_NOT_FRESH, renewSession, rate limits, X-Forwarded-For, CF-Connecting-IP, encryptOAuthTokens, account_not_linked or trustedProviders.
---

# Entro Auth: hardening a deployment

Source of truth: `docs/content/docs/reference/security.mdx`, `docs/content/docs/concepts/rate-limit.mdx`, `docs/content/docs/concepts/cookies.mdx`, `docs/content/docs/concepts/session-management.mdx`, `docs/content/docs/concepts/oauth.mdx`, `docs/content/docs/concepts/users-accounts.mdx` and `docs/content/docs/reference/options.mdx` in the Entro Auth repository. Where the docs and the code disagree, this skill follows the code and names the file. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`. This skill describes `1.8`.

Details are in two reference files:
- [references/rate-limiting.md](references/rate-limiting.md): default rules, storage, the client IP address, Cloudflare.
- [references/account-linking.md](references/account-linking.md): when a provider sign-in links, signs up or is refused.

## Production checklist

1. A random secret of 32 characters or more, generated for this environment only (see "The secret").
2. `baseURL` set explicitly, or `ENTRO_AUTH_URL`.
3. `trustedOrigins` lists only your own origins. No `http://localhost:3000` in production.
4. `advanced.disableCSRFCheck` and `advanced.disableOriginCheck` not set (or `false`).
5. Cookies come out `Secure` (an `https://` `baseURL` does it). `crossSubDomainCookies` only if you need it, with the narrowest `domain`.
6. Rate limiting: a shared `storage` on serverless or with several instances, and a client IP header that clients cannot forge.
7. `account.encryptOAuthTokens` left on (the default), unless you encrypt provider tokens yourself. Keep old secrets in `secrets` when you rotate, or stored tokens can't be decrypted.
8. Account linking left at its defaults unless you have a reason. Never list a provider in `trustedProviders` that does not verify email addresses.
9. Your own routes that call `auth.api` check the request origin and validate redirect URLs themselves.
10. Check: `npx @entro314labs/entro-auth-cli@latest info` prints the resolved configuration with secrets redacted.

## The secret

Entro Auth signs cookies and encrypts tokens with the secret. It reads `secret`, then `ENTRO_AUTH_SECRET`, then `AUTH_SECRET`.

1. Generate one per environment: `npx @entro314labs/entro-auth-cli@latest secret` or `openssl rand -base64 32`.
2. On Cloudflare Workers, store it with `npx wrangler secret put ENTRO_AUTH_SECRET` (`docs/content/docs/guides/cloudflare.mdx`).
3. Never deploy a secret from a development `.env`, a sample or a test. Startup only refuses the built-in default secret, and only when `NODE_ENV` is `production`. A short or low-entropy secret is a warning, not an error. Under `NODE_ENV=test` no check runs (`packages/entro-auth/src/context/create-context.ts`). So a reused secret passes silently.

### Rotation

Use versioned secrets (`secrets` or `ENTRO_AUTH_SECRETS`):

```ts
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({
	secrets: [
		{ version: 2, value: process.env.AUTH_SECRET_V2 ?? "" },
		{ version: 1, value: process.env.AUTH_SECRET_V1 ?? "" },
	],
});
```

Or `ENTRO_AUTH_SECRETS=2:<new>,1:<old>`.
- The first entry encrypts everything new. The others only decrypt. Version gaps are allowed.
- New encrypted data carries its key version. Data is re-encrypted with the current key only when it is next written, so keep an old version listed while data encrypted with it may still be read.
- `secret` stays as the fallback for data from before versioning (bare-hex format).
- Ordinary rotation needs no migration or downtime. A different case: upgrading from a release that used one shared key to purpose-specific keys changes the format of pending OAuth and SAML state cookies and OAuth Proxy payloads. Upgrade every server together and expect sign-ins started before the cutover to fail with `state_invalid`.

## baseURL, trustedOrigins and the origin check

- Set `baseURL` (or `ENTRO_AUTH_URL`). Inference from the request is not recommended. For several hosts, use the object form `baseURL: { allowedHosts, protocol, fallback }` (`docs/content/docs/guides/dynamic-base-url.mdx`).
- `advanced.trustedProxyHeaders: true` builds the base URL from `X-Forwarded-Host` and `X-Forwarded-Proto`. Turn it on only when your proxy sets both and clients cannot. Otherwise a client steers your redirects and callback URLs.
- `trustedOrigins` takes exact origins, wildcards (`https://*.example.com`), custom schemes (`myapp://`) or an async function of the request. The function runs on every request. It is also called with no request (at startup, and on some `auth.api` calls), so return your defaults then.
- Relative callback URLs must start with a single `/`. Protocol-relative URLs, backslashes and encoded separators are refused.

What the check does for requests that reach `auth.handler`:
1. A state-changing request that carries cookies must have an `Origin` (or `Referer`) in `trustedOrigins`. Otherwise 403 with `INVALID_ORIGIN` or `MISSING_OR_NULL_ORIGIN`.
2. `callbackURL`, `errorCallbackURL`, `newUserCallbackURL` and `redirectTo` must be trusted (open-redirect protection).
3. First sign-in CSRF: the email sign-in and sign-up routes and body-less routes block a cookie-less cross-site navigation (Fetch Metadata), and validate any `Origin` or `Referer`. Native and server clients that send neither are let through. If they send one, it must be trusted.
4. Session cookies are `SameSite=Lax`, and state changes avoid simple requests.

Your own routes: a direct `auth.api` call skips all of the above, even with the browser's headers, including the redirect URL checks. In a route that changes state for a cookie-authenticated request, check the origin yourself:

```ts
const origin = request.headers.get("origin");
const context = await auth.$context;
if (!origin || !context.isTrustedOrigin(origin)) {
	return new Response(null, { status: 403 });
}
```

`isTrustedOrigin` knows the origins resolved at startup, not ones your `trustedOrigins` function adds per request.

The two switches:
- `advanced.disableCSRFCheck: true` turns off the origin header and Fetch Metadata checks.
- `advanced.disableOriginCheck: true` turns off redirect URL validation **and** the CSRF checks. The docs say the two cannot be separated today.
- Under `NODE_ENV=test`, `disableOriginCheck` defaults to `true`, so both the redirect URL validation and the CSRF checks are off. A test of `trustedOrigins` therefore passes whatever the config says. Set `advanced: { disableOriginCheck: false }` to test it (`packages/entro-auth/src/context/create-context.ts`, `packages/entro-auth/src/api/middlewares/origin-check.ts`).

## Cookies

- All cookies are `httpOnly`, `SameSite=Lax` by default, and named `<prefix>.<name>` with the prefix `entro-auth` (`advanced.cookiePrefix` changes it).
- `Secure` is decided in this order (`packages/entro-auth/src/cookies/index.ts`): `advanced.useSecureCookies`, then a dynamic `baseURL` `protocol` of `"https"` or `"http"`, then a static `baseURL` that starts with `https://`, then `NODE_ENV === "production"`. A secure cookie also gets the `__Secure-` name prefix. Set `baseURL` to the public `https://` origin. `useSecureCookies: true` forces the flag in every environment.
- The session token cookie is signed, not encrypted. The `session_data` cache cookie is signed (`compact`, `jwt`) or encrypted (`jwe`).
- `advanced.defaultCookieAttributes` sets attributes for every cookie. `advanced.cookies.<name>` sets them for one.
- `advanced.crossSubDomainCookies: { enabled: true, domain }` shares the session across subdomains. Use it only when needed, pick the most specific domain, and keep untrusted services (status pages, user content) on another domain. Without it, cookies are host-only.
- Front end and API on different sites: Safari blocks the API's cookies as third-party. Serve the API through a reverse proxy on the front end's domain, or use a shared parent domain with `crossSubDomainCookies`.

## Sessions: expiry and freshness

- `session.expiresIn` (default 7 days) and `session.updateAge` (default 1 day: a used session older than this gets its expiry extended). `disableSessionRefresh: true` gives a hard expiry.
- `session.freshAge` (default 1 day) is how recently the session must have signed in for sensitive endpoints. It is measured from the session's `createdAt`. Don't set it to `0`: that turns the check off.
- `session.cookieCache`: a revoked session still passes cached reads on other devices until `maxAge`. Keep `maxAge` short, or pass `disableCookieCache: true` where it must be current.

### Endpoints that need a fresh session

They answer 403 `SESSION_NOT_FRESH` otherwise. From `freshSessionMiddleware` and `assertFreshSession` (`packages/entro-auth/src/api/routes/session.ts`):
- `/link-social` (also a re-link for more scopes) and `/unlink-account`.
- `/list-sessions` (it returns tokens).
- `/delete-user` without a password, when no deletion email (`sendDeleteAccountVerification`) is configured.
- `/change-email`, unless `sendChangeEmailConfirmation` has the current address confirm.
- `/email-otp/request-email-change`, unless `verifyCurrentEmail` asks the current address for a code.
- Two-factor with `allowPasswordless`, for an account without a password: `enable`, `disable`, `getTotpUri`, `generateBackupCodes`.
- Passkey registration (`/passkey/generate-register-options`, `/passkey/verify-registration`) while `registration.requireSession` is on (the default) (`packages/passkey/src/routes.ts`).

Not gated on purpose: `/list-devices` (no tokens) and `revokeSession`, `revokeOtherSessions`, `revokeSessions`. An owner must be able to sign a thief out at once.

### Making a session fresh again (step-up)

The session keeps its id and expiry, gets a new token and is fresh from that moment. What was issued in it (OAuth or MCP grants) stays valid. The cookie is updated and the response carries `token`. A client that stores the token itself, such as one using the bearer plugin, must keep the new one, because the old one stops working.

1. Password: `authClient.renewSession({ password })` (`/renew-session`). A wrong password is 400 `INVALID_PASSWORD` and leaves the session as it was. Rate limited as sign-in is (3 per 10 seconds).
2. No password: with the email OTP plugin, send a `sign-in` code with `sendVerificationOtp`, then `authClient.emailOtp.renewSession({ otp })` (`/email-otp/renew-session`). The code is checked against the signed-in account's address only.
3. Two-factor on: a right code from `verifyTotp`, `verifyOtp` or `verifyBackupCode` sent while signed in. Both endpoints above refuse such an account with 403 `SECOND_FACTOR_REQUIRED`.

Handle `SESSION_NOT_FRESH` in one place: ask the user to prove it again with one of these, then retry the call.

## Rate limiting

- On in production, off elsewhere unless `rateLimit.enabled: true`. Default 100 requests per 10 seconds per IP and path. Sign-in, sign-up, change-password, change-email and `/renew-session` get 3 per 10 seconds. Requests through `auth.api` are never limited.
- The default `storage` is memory. Serverless and multi-instance deployments need `"database"` (run `migrate` or `generate` for the `rateLimit` table) or `"secondary-storage"`, or a `customStorage` with an atomic `consume`.
- The client IP comes from `X-Forwarded-For` by default, which clients can set. Configure `advanced.ipAddress` for your network. On Cloudflare, add `cloudflare()` from `@entro314labs/entro-auth-cloudflare`.
- Don't set `advanced.ipAddress.disableIpTracking: true` to silence a warning: it turns the rate limiter off for every HTTP request.

Details, rules and code: [references/rate-limiting.md](references/rate-limiting.md).

## OAuth providers: tokens, linking and sign-up

- `account.encryptOAuthTokens: true` encrypts access, refresh and ID tokens with the secret before they are written. `getAccessToken` and `refreshToken` decrypt them for you. Tokens stored in plain text before you turned it on are read as they are, because a heuristic detects encrypted values (`packages/entro-auth/src/oauth2/utils.ts`). From reading that heuristic, a plain token that is all even-length hex would be misread (not verified by a test). Don't also encrypt them in `databaseHooks` (the older approach in `docs/content/docs/concepts/users-accounts.mdx`): they would be encrypted twice.
- Implicit linking (a provider sign-in whose email matches an existing user) needs both the provider's verified email (or a trusted provider) and a verified local email. Otherwise it is refused with `account_not_linked`. `disableImplicitLinking: true` refuses it always and leaves `linkSocial` as the only way.
- `requireEmailVerification: true` on a provider holds back the session while the email is unverified. It is off by default and separate from `emailAndPassword.requireEmailVerification`.
- `disableImplicitSignUp: true` on a provider creates users only when the sign-in passes `requestSignUp: true`. `disableSignUp: true` creates none.

Rules, options and errors: [references/account-linking.md](references/account-linking.md).

## Server-only endpoints

These are on `auth.api` with no HTTP route (`packages/entro-auth/src/api/server-only-endpoints.test.ts`): `setPassword`, `addMember`, `viewBackupCodes`, `generateTOTP`, `createVerificationOTP`, `getVerificationOTP`, `signJWT`, `verifyJWT`.
- Don't wrap one in a route that only checks for a session. `setPassword` is server-only because a session alone would then add a password to an account. Check the session's `createdAt` against your own limit or ask for another proof first. The same holds for `viewBackupCodes`.
- `disabledPaths` removes routes you don't use, for example `/sign-up/email` in an invite-only app. Don't disable `/link-social` in an app with two-factor and providers.

## Observability

OpenTelemetry spans are emitted for endpoints, hooks, middleware and database operations (`docs/content/docs/reference/instrumentation.mdx`, experimental). You need your own TracerProvider and exporter. `experimental.instrumentation.enabled: false` turns them off. Spans are tracing, not an audit log. Entro Auth logs a rejected origin with `Invalid origin:` at error level.

## Common mistakes

- A test suite that passes for any `trustedOrigins`, because `NODE_ENV=test` turns the check off.
- Leaving `http://localhost:3000` in production `trustedOrigins`.
- Rate limiting in memory on serverless, or behind a proxy without `ipAddressHeaders` or `trustedProxies`. Everyone then shares one counter, or each client picks its own.
- A route that calls `auth.api` with the browser's headers and an unchecked `callbackURL`.
- `trustedProviders` set to a provider that does not verify emails. That widens takeover risk.
- `freshAge: 0` to make `SESSION_NOT_FRESH` go away, in place of handling it with a step-up.
- Rotating the secret by replacing it, which makes encrypted tokens and pending flows unreadable. Use `secrets`.

## Testing

Use `getTestInstance()` from `@entro314labs/entro-auth/test`, and pass client plugins in `clientOptions.plugins`. It turns rate limiting off and runs under `NODE_ENV=test`, so switch on what you test. Your options replace its top-level keys:

```ts
import { getTestInstance } from "@entro314labs/entro-auth/test";

const { client, testUser } = await getTestInstance({
	trustedOrigins: ["https://app.example.com"],
	advanced: { disableOriginCheck: false },
	rateLimit: { enabled: true },
});

const res = await client.signIn.email({
	email: testUser.email,
	password: testUser.password,
	callbackURL: "https://evil.example/landing",
});
// expect(res.error?.status).toBe(403)
// expect(res.error?.message).toBe("Invalid callbackURL")
```

Without `disableOriginCheck: false` the same call signs in, which is the proof the check ran. To send an `Origin` header for one call, pass `fetchOptions: { headers }` with the body. Assert the outcome that proves the check ran: the error status and message (the repository's own tests in `packages/entro-auth/src/api/middlewares/origin-check.test.ts` assert those), `SESSION_NOT_FRESH` on a gated endpoint, a 429 with `X-Retry-After`, or the stored row (an encrypted `accessToken` differs from the provider's).
