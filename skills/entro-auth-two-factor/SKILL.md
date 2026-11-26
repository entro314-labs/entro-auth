---
name: entro-auth-two-factor
description: Add, configure and debug two-factor authentication in an app that uses Entro Auth (@entro314labs/entro-auth). Covers the twoFactor plugin, authenticator-app (TOTP) and sent-code (OTP) setup, backup codes, trusted devices, the second sign-in step on web and Expo, provider sign-in on accounts with two-factor on (PROVIDER_NOT_LINKED), step-up with fresh sessions, and account lockout. Use when the user mentions 2FA, MFA, TOTP, authenticator apps, backup codes, twoFactorRedirect, or a second sign-in step with Entro Auth.
---

# Entro Auth: two-factor authentication

Source of truth: `docs/content/docs/plugins/2fa.mdx` and the plugin at `packages/entro-auth/src/plugins/two-factor/` in the Entro Auth repository. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`. They match the installed version; this skill describes `1.8`.

## Setup

1. Server plugin. Set `appName` (or `issuer`), because authenticator apps show it:
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";
   import { twoFactor } from "@entro314labs/entro-auth/plugins";

   export const auth = entroAuth({
     appName: "My App",
     plugins: [twoFactor()],
   });
   ```
2. Schema. Run `npx @entro314labs/entro-auth-cli@latest migrate` (built-in Kysely adapter) or `generate` (Drizzle and others) **before deploying**. The plugin adds:
   - `user.twoFactorEnabled` and `user.twoFactorClaim`;
   - a `twoFactor` table, with `userId` unique (index `twoFactor_userId_unique`).

   The migration fails if an account already holds two rows. Delete the extras first.
3. Client plugin:
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/client";
   import { twoFactorClient } from "@entro314labs/entro-auth/client/plugins";

   export const authClient = createAuthClient({
     plugins: [twoFactorClient({ onTwoFactorRedirect({ twoFactorMethods }) { /* show the step */ } })],
   });
   ```
   `twoFactorPage: "/two-factor"` redirects instead, with a full page load.
4. Check: sign in as a user with two-factor on. The response has `twoFactorRedirect: true` and `twoFactorMethods`, and no session cookie is set until the code is checked.

## Turning it on
- `authClient.twoFactor.enable({ password, method })`:
  - `"totp"` (the default) returns `totpURI` and `backupCodes`. `twoFactorEnabled` stays `false` until the first code is checked with `verifyTotp`, unless `skipVerificationOnEnable: true`.
  - `"otp"` turns it on at once and needs `otpOptions.sendOTP` on the server.
  - With the passkey plugin's `secondFactor: true`, `"passkey"` is also accepted.
- A password is required when the account has one. For accounts without a password (provider, passkey, magic link), set `allowPasswordless: true`. Enabling, disabling, reading the TOTP URI and generating backup codes then need a **fresh session** (`session.freshAge`), and fail with `SESSION_NOT_FRESH` (403) otherwise.
- Render the QR code locally. The `totpURI` contains the shared secret, so never send it to a third-party QR service.
- Errors while setting up:
  - `TOTP_ALREADY_ENABLED`: disable first.
  - `SETUP_ALREADY_STARTED` (409): another setup won the race; start again.
  - `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409): safe to retry.
  - `SECOND_FACTOR_CHANGE_TIMED_OUT` (409): part may be written. Re-read the state, then start again.

## The second sign-in step
- By default (`enforceOn: "all"`), **every** sign-in that ends in a session is held back:
  - password, email OTP, magic link and phone code;
  - social and SSO providers, including through the OAuth proxy;
  - One Tap and SIWE;
  - an email verification that signs in.

  `enforceOn: "credentials"` limits it to password sign-in, as before 1.8. Don't suggest that unless the user asks.
- JSON endpoints answer `twoFactorRedirect: true` and `twoFactorMethods` (for example `["totp","otp"]`), plus `twoFactorBackupCodes`.
- Redirecting sign-ins (provider callbacks, magic links) keep their redirect and add `?twoFactorRedirect=true&twoFactorMethods=totp,otp` to it. That landing page must be reachable signed out, and must offer the step when it sees those parameters. In Expo, `signIn.social` resolves with `twoFactorRedirect: true` in `data`.
- To check the code, use `twoFactor.verifyTotp({ code, trustDevice })`, `twoFactor.sendOtp()` then `twoFactor.verifyOtp({ code })`, or `twoFactor.verifyBackupCode({ code })`.
- With `auth.api.*` on the server:
  - Pass the request headers.
  - Forward the cookies from one call into the next (`returnHeaders: true`).
  - Test with `"twoFactorRedirect" in response`. The type does not infer it.
- Hooks: while a challenge is pending, `ctx.context.newSession` is `null`. An `after` hook on a sign-in endpoint must check for null.

## Providers on accounts with two-factor on
- A provider that is **not yet linked** is not linked implicitly to an account with two-factor on. The sign-in is refused with `PROVIDER_NOT_LINKED` (403): as `error=PROVIDER_NOT_LINKED` on the error URL, or in JSON for ID-token sign-in.
- The user signs in another way, passes the second step, and calls `authClient.linkSocial({ provider })`. **Don't add `/link-social` to `disabledPaths`** in an app that has both two-factor and providers, or those users can never add a provider.
- Handle `PROVIDER_NOT_LINKED` and `account_not_linked` separately on the error page: they mean different things.
- Linking needs a fresh session.

## Step-up (fresh sessions)
- A right code from `verifyTotp`, `verifyOtp` or `verifyBackupCode` sent **while signed in** renews the session. It keeps the same session ID and expiry, gets a new token, and is fresh again. OAuth or MCP grants issued in that session stay valid. Clients that store the token must take the new one from the response.
- Enabling and disabling renew the session the same way.
- For an account with two-factor on, a code is the only way back to a fresh session. `/renew-session` (password) and `/email-otp/renew-session` refuse it with `SECOND_FACTOR_REQUIRED` (403).

## Lockout, trusted devices, backup codes
- Failed checks share one counter per account across TOTP, OTP and backup codes. After `accountLockout.maxFailedAttempts` (default 10), the account is locked for `durationSeconds` (default 900): HTTP 429 with `ACCOUNT_TEMPORARILY_LOCKED`. Wrong codes sent while signed in count too.
- `trustDevice: true` skips the step on that device for `trustDeviceMaxAge`. The trust is refreshed on each sign-in. It does **not** let an unlinked provider through.
- `generateBackupCodes({ password })` replaces every existing code. Each code works once.
- `viewBackupCodes` is server-only (`auth.api.viewBackupCodes({ body: { userId } })`). Call it only behind a fresh session.
- `backupCodeOptions.storeBackupCodes` and `otpOptions.storeOTP` accept `"encrypted"` or a custom encryptor. Prefer encrypted in production.

## Common mistakes
- Deploying the plugin before running the migration. Every two-factor change writes `twoFactorClaim` and fails without it.
- A second-step page that only signed-in users can reach.
- Assuming a provider sign-in on an account with two-factor on creates the link.
- Calling `enable` again to show backup codes. Once two-factor is on, `enable` returns no `backupCodes`; use `generateBackupCodes`.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test` and pass `twoFactorClient()` in `clientOptions.plugins`. For a regression test, assert something only the second step produces: the session cookie, or the `user.id` returned after `verifyTotp`.
