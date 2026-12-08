---
name: entro-auth-email-password
description: Set up, configure and debug email and password sign-in in an app that uses Entro Auth (@entro314labs/entro-auth). Covers emailAndPassword, sending email, email verification (sendVerificationEmail, sendOnSignUp, sendOnSignIn, requireEmailVerification, autoSignInAfterVerification), sign-up enumeration protection, a second sign-up for an unverified address, password reset (sendResetPassword, token expiry, revoking sessions), change password, the server-only setPassword and the route an app writes around it, password length rules, custom hashing and hash migration, the emailOTP plugin for code-first sign-in and session renewal, the haveIBeenPwned plugin, and the rate limits on these endpoints. Use when the user mentions email/password sign-up or sign-in, verification emails, EMAIL_NOT_VERIFIED, forgot or reset password, change or set password, password hashing, email OTP codes, compromised passwords, or renewing a session that is not fresh (SESSION_NOT_FRESH) with Entro Auth.
---

# Entro Auth: email and password

Source of truth: `docs/content/docs/authentication/email-password.mdx`, `docs/content/docs/concepts/email.mdx` and the routes in `packages/entro-auth/src/api/routes/` (`sign-up.ts`, `sign-in.ts`, `password.ts`, `update-user.ts`, `email-verification.ts`) in the Entro Auth repository. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`. They match the installed version; this skill describes `1.8`. Where the docs and the source disagree, this skill follows the source and says so.

More detail:
- [references/passwords.md](references/passwords.md): custom hashing and migrating hashes, the set-password route, Have I Been Pwned.
- [references/email-otp.md](references/email-otp.md): the emailOTP plugin (code-first sign-in, verification, reset, session renewal).
- Two-factor and the held-back sign-in: the `entro-auth-two-factor` skill.

## Setup

1. Server. Email and password is off until `enabled: true`:
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";

   export const auth = entroAuth({
     emailAndPassword: {
       enabled: true,
       minPasswordLength: 8, // default
       maxPasswordLength: 128, // default
     },
   });
   ```
   `disableSignUp: true` keeps sign-in and refuses `/sign-up/email` with `EMAIL_PASSWORD_SIGN_UP_DISABLED`.
2. Email sender. Entro Auth sends no mail itself: every flow takes a function you write with your transactional provider. The response must not wait for the send, or its timing reveals which addresses exist. Entro Auth passes the promise your function returns to `ctx.context.runInBackgroundOrAwait` (`packages/entro-auth/src/context/create-context.ts`):
   - with `advanced.backgroundTasks.handler` set (for example the platform's `waitUntil`), that promise goes to the handler and is not awaited. Return or `await` the send inside your function. This is the setup for serverless runtimes;
   - without a handler, your function is awaited. Start the send with `void` (as the docs examples do) on a long-lived server. On serverless, a `void` send can be cut off when the response ends.
3. Client:
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/client";

   export const authClient = createAuthClient();
   await authClient.signUp.email({ name: "Ada", email: "ada@example.com", password: "a-long-password" });
   await authClient.signIn.email({ email: "ada@example.com", password: "a-long-password", rememberMe: true });
   ```
   Calling `auth.api.signUpEmail` / `signInEmail` from server code means the session cookie must be passed back to the browser; Next.js and SvelteKit have cookie plugins for server actions (see the integration pages).
4. Check: sign up, then sign in. The response has `token` and `user`, and a session cookie is set. A wrong password answers 401 `INVALID_EMAIL_OR_PASSWORD`, the same as an unknown address.

The password is stored in the `account` table, on a row with `providerId: "credential"`, not on `user`.

## Email verification

1. Give a sender:
   ```ts
   emailVerification: {
     sendVerificationEmail: async ({ user, url, token }, request) => {
       void sendEmail({ to: user.email, subject: "Verify your email", text: url });
     },
     autoSignInAfterVerification: true, // the link also signs the user in
   },
   ```
2. Choose when it is sent:
   - `sendOnSignUp`: `true` always sends after a sign-up, `false` never does, unset follows `emailAndPassword.requireEmailVerification`.
   - `sendOnSignIn: true` sends it again when an unverified user signs in with a password, and only while `requireEmailVerification` is on. (`sign-in.ts`)
   - Manually: `authClient.sendVerificationEmail({ email, callbackURL: "/" })`.
3. Gate sign-in with `emailAndPassword.requireEmailVerification: true`. An unverified password sign-in is refused with 403 `EMAIL_NOT_VERIFIED`. Provider sign-ins are not gated by this; they have a per-provider `requireEmailVerification` (`docs/content/docs/concepts/oauth.mdx`).
4. The link opens `/verify-email?token=...&callbackURL=...`. On success it redirects to `callbackURL`. On failure it redirects there with `?error=` and a code such as `INVALID_TOKEN` or `TOKEN_EXPIRED`. Without a `callbackURL` it answers 401 JSON. To build your own link, take `token` and call `authClient.verifyEmail({ query: { token } })`.
5. `emailVerification.expiresIn` sets the token life (default 3600 seconds). `beforeEmailVerification` and `afterEmailVerification` run around marking the address verified.

During a sign-up the email is sent after the account is committed, so a rolled-back sign-up sends nothing. If the sender throws, the sign-up still succeeds and the error is logged. To refuse a sign-up, use a `user.create.before` database hook, not the sender.

### Sign-up enumeration protection
- With `requireEmailVerification: true` or `autoSignIn: false`, signing up with a registered address answers 200 with `token: null` and a synthetic user, the same as a new sign-up. Otherwise it answers 422 `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`.
- `onExistingUserSignUp({ user }, request)` runs in that generic mode to warn the owner. It fires with `autoSignIn: false` too (`sign-up.ts`; `docs/content/docs/concepts/email.mdx` names only `requireEmailVerification`). It runs after the commit; a throw is logged.
- If plugins add user fields (admin, two-factor, phone number), build the synthetic user with `customSyntheticUser` so the fake answer has the same keys in the same order.

### A second sign-up for an unverified address
With `requireEmailVerification: true`, a password given at sign-up proves nothing until the address is verified. When a second sign-up arrives for an address that is still unverified (`sign-up.ts`):
- same password as the pending one: the account keeps it;
- different password: the credential account is removed, so the account has **no password**. Whoever verifies the address inherits nothing another party chose;
- either way the second sign-up is sent the verification a new sign-up would get (subject to `sendOnSignUp`), and it gets the generic 200 answer;
- a verified account is not touched.

After verifying, such a user signs in with neither password (`INVALID_EMAIL_OR_PASSWORD`) and sets one through password reset. So an app with `requireEmailVerification` must also configure `sendResetPassword` and link "Forgot password?" from the sign-in screen.

## Password reset

1. Server:
   ```ts
   emailAndPassword: {
     enabled: true,
     sendResetPassword: async ({ user, url, token }, request) => {
       void sendEmail({ to: user.email, subject: "Reset your password", text: url });
     },
     resetPasswordTokenExpiresIn: 3600, // seconds, default
     revokeSessionsOnPasswordReset: true, // default; false keeps other sessions
     onPasswordReset: async ({ user }, request) => { /* audit, notify */ },
   },
   ```
   Without `sendResetPassword`, `/request-password-reset` answers 400 `RESET_PASSWORD_DISABLED`.
2. Request: `authClient.requestPasswordReset({ email, redirectTo: "https://example.com/reset-password" })`. The answer is the same whether or not the address exists. `redirectTo` must be a trusted origin or a relative path.
3. The emailed `url` goes through `/reset-password/:token`, which redirects to `redirectTo?token=...`, or `redirectTo?error=INVALID_TOKEN` for an unknown or expired token. **Pass `redirectTo`**: without it the link has an empty `callbackURL` and lands on the auth `/error` page with `error=INVALID_TOKEN` (`password.ts`). Alternatively build your own link from `token`.
4. Reset page: read `token` from the query and call `authClient.resetPassword({ newPassword, token })`. Errors: `INVALID_TOKEN` (unknown, expired or already used), `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `PASSWORD_COMPROMISED` with Have I Been Pwned.

What the reset does:
- The new password is checked before the token is spent, so a rejected password leaves the link usable.
- An account with no credential row (provider-only, or the unverified case above) gets one: reset is the supported way for such a user to get a password.
- `revokeSessionsOnPasswordReset` revokes every session. With the OAuth provider plugin it also revokes the user's access and refresh tokens unless `revokeGrantsOnPasswordReset` is `false` (`docs/content/docs/plugins/oauth-provider/openid-connect.mdx`).
- Token, revocation and new password are written in one transaction when the adapter has transactions on. Without them, a failed write can leave sessions revoked and the token spent with the old password still in place. Sessions in secondary storage are removed after the commit, best effort.
- `onPasswordReset` runs after the commit. If it throws, the request returns an error but the password has already changed.

## Changing and setting a password

- **Change** (signed in, has a password): `authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })`. Errors: `INVALID_PASSWORD` (wrong current password), `CREDENTIAL_ACCOUNT_NOT_FOUND` (no password yet). With `revokeOtherSessions` every session is revoked and a new one is issued; the response carries its `token`, so a client that stores the token must replace it. It needs a live session, not a fresh one.
- **Set** (signed in, no password yet): `auth.api.setPassword({ body: { newPassword }, headers })` is **server-only by design**; over HTTP a session alone would add a credential. It refuses an account that already has one with `PASSWORD_ALREADY_SET`. It checks only for a live session, not a fresh one, so the route you write around it must check freshness or another proof (`docs/content/docs/concepts/users-accounts.mdx`). See [references/passwords.md](references/passwords.md#set-password-route). The simplest alternative is to send the user through password reset.
- **Verify** a password before a sensitive action: `auth.api.verifyPassword({ body: { password }, headers })`, server-only.
- **Fresh session.** Endpoints such as `/link-social`, `/list-sessions` and `/change-email` without confirmation answer 403 `SESSION_NOT_FRESH` when the session signed in longer ago than `session.freshAge` (default one day). Renew it in place instead of signing in again: `authClient.renewSession({ password })`, or for an account without a password `authClient.emailOtp.renewSession({ otp })` (emailOTP plugin). A wrong password answers 400 `INVALID_PASSWORD`. Both refuse an account with two-factor on with `SECOND_FACTOR_REQUIRED` (see `entro-auth-two-factor`).

## Password policy and hashing

- Length is the only built-in rule: `minPasswordLength` (default 8) and `maxPasswordLength` (default 128), checked on sign-up, change, set and reset (400 `PASSWORD_TOO_SHORT` / `PASSWORD_TOO_LONG`). Sign-in checks only the maximum. Anything else (character classes, blocklists) goes in a `before` hook or your own route.
- Breached passwords: the `haveIBeenPwned()` plugin from `@entro314labs/entro-auth/plugins` refuses them with `PASSWORD_COMPROMISED` on sign-up, change and reset. See [references/passwords.md](references/passwords.md#have-i-been-pwned).
- Hashing defaults to scrypt. `emailAndPassword.password: { hash, verify }` replaces it, for example to accept hashes imported from another system. See [references/passwords.md](references/passwords.md#custom-hashing-and-migrating-hashes).

## Rate limits

The limiter is on in production and off in development unless `rateLimit.enabled: true`. The general rule is 100 requests per 10 seconds per IP. Built-in stricter rules (`packages/entro-auth/src/api/rate-limiter/index.ts`):

| Paths | Limit |
| --- | --- |
| `/sign-in/*`, `/sign-up/*`, `/change-password`, `/change-email`, `/renew-session` | 3 per 10 s |
| `/request-password-reset`, `/send-verification-email` | 3 per 60 s |
| emailOTP endpoints, including `/sign-in/email-otp` and `/email-otp/renew-session` | 3 per 60 s (plugin `rateLimit` option) |

A plugin rule wins over the built-in one for the same path, and `rateLimit.customRules` wins over both. A blocked request answers 429 `TOO_MANY_REQUESTS` with an `X-Retry-After` header. Counts are per client IP, read from `X-Forwarded-For` by default: set `advanced.ipAddress` for how requests reach your server (`docs/content/docs/concepts/rate-limit.mdx`). When no IP can be read, all requests to a path share one bucket. Storage is in memory by default, which the docs say may not suit serverless environments; use `storage: "database"` or `"secondary-storage"` there.

## Common mistakes
- Forgetting `enabled: true`: sign-in answers `EMAIL_PASSWORD_DISABLED`.
- `requireEmailVerification` without `sendVerificationEmail`: users can never verify, and every sign-in answers `EMAIL_NOT_VERIFIED`.
- `requireEmailVerification` without `sendResetPassword`: a user whose pending password was removed by a second sign-up has no way to set one.
- Calling `requestPasswordReset` without `redirectTo`.
- Making the response wait for the email send (awaiting it with no `backgroundTasks` handler), or on serverless, a `void` send with no handler, which can be cut off.
- Exposing `setPassword` through a route with no freshness check.
- Expecting the old token to work after `changePassword({ revokeOtherSessions: true })`, `renewSession` or a reset with revocation.
- Showing "this email is already registered" while relying on enumeration protection: in generic mode the API never says so.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test`; pass client plugins (such as `emailOTPClient()`) in `clientOptions.plugins`, never a separate `createAuthClient`. Capture emails by pushing `token` or `url` from `sendVerificationEmail` / `sendResetPassword` into an array, then call `auth.api.verifyEmail({ query: { token } })` or `auth.api.resetPassword({ body: { token, newPassword } })`. Pass `{ disableTestUser: true }` when the test owns every account. Unless the options set `emailAndPassword.password`, the test instance swaps scrypt for a fast test hash, so don't assert hash formats. The test instance turns the rate limiter off (`rateLimit: { enabled: true }` to test limits) and, under `NODE_ENV=test`, the origin check. Disable Have I Been Pwned (`enabled: false`) unless the test is about it, since it calls a network API. For a regression test, assert something only the stage under test produces: after a reset, that the new password signs in and the old one answers `INVALID_EMAIL_OR_PASSWORD`. The existing pattern for the unverified second sign-up is in `packages/entro-auth/src/api/routes/sign-up.test.ts` ("a repeated sign-up for an unverified address").
