# Email OTP: code-first sign-in, verification, reset and session renewal

Part of the `entro-auth-email-password` skill. Sources: `docs/content/docs/plugins/email-otp.mdx` and `packages/entro-auth/src/plugins/email-otp/` (`index.ts`, `routes.ts`, `types.ts`, `error-codes.ts`).

The plugin sends a short numeric code instead of a link. It can sign users in with no password at all, verify addresses, reset passwords, change the address, and renew a session for an account that has no password. It works alongside `emailAndPassword` or on its own.

## Setup

1. Server:
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";
   import { emailOTP } from "@entro314labs/entro-auth/plugins";
   import { sendEmail } from "./email";

   export const auth = entroAuth({
     plugins: [
       emailOTP({
         async sendVerificationOTP({ email, otp, type }) {
           // type: "sign-in" | "email-verification" | "forget-password" | "change-email"
           void sendEmail({ to: email, subject: `Your code: ${otp}`, text: `Code for ${type}: ${otp}` });
         },
       }),
     ],
   });
   ```
2. Client:
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/client";
   import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";

   export const authClient = createAuthClient({ plugins: [emailOTPClient()] });
   ```
3. Check: send a `sign-in` code to a new address and sign in with it. A user is created with `emailVerified: true` and a session cookie is set.

## Sign in with a code

1. `authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" })`. The answer is `{ success: true }` either way.
2. `authClient.signIn.emailOtp({ email, otp, name?, image? })`. `name`, `image` and configured additional user fields are used only when the address is new.
- An unknown address is registered automatically. `disableSignUp: true` stops that: no code is sent to an unknown address, and signing in with one answers `INVALID_OTP`.
- **An existing account whose address was never verified** is cleaned before it is signed in: its password and other linked accounts are removed and its sessions revoked, then the address is marked verified (`packages/entro-auth/src/db/revoke-unproven-account-access.ts`). The code proves who holds the mailbox; nothing set up before that proof carries over. The user sets a password again through reset.
- With the two-factor plugin on (its default `enforceOn: "all"`), a code sign-in is held back for the second step like a password sign-in.

## Renew the session

For an account without a password, this is the way back to a fresh session (`SESSION_NOT_FRESH` from `/link-social`, `/list-sessions`, the email change, or your own set-password route):

1. `authClient.emailOtp.sendVerificationOtp({ email: user.email, type: "sign-in" })`.
2. `authClient.emailOtp.renewSession({ otp })` while signed in.
- The code is checked against the signed-in account's own address, never one from the request.
- The session keeps its id and expiry, gets a new token (cookie and `token` in the answer) and counts as fresh from now. A client that stores the token must replace it.
- An account with two-factor on is refused with 403 `SECOND_FACTOR_REQUIRED` and checks a code of its second step instead.

## Verify an address

- `sendVerificationOtp({ email, type: "email-verification" })`, then `authClient.emailOtp.verifyEmail({ email, otp })`. With `emailVerification.autoSignInAfterVerification` it also signs the user in.
- `sendVerificationOnSignUp: true` sends an `email-verification` code after every sign-up.
- `overrideDefaultEmailVerification: true` makes every core verification (sign-up, sign-in with `sendOnSignIn`, `sendVerificationEmail`) send a code instead of a link, through your `sendVerificationOTP`.

## Reset a password

1. `authClient.emailOtp.requestPasswordReset({ email })` sends a `forget-password` code. (`/forget-password/email-otp` is deprecated.)
2. Optional: `authClient.emailOtp.checkVerificationOtp({ email, type: "forget-password", otp })` to validate before showing the password form. A right code stays usable; a wrong one counts as an attempt.
3. `authClient.emailOtp.resetPassword({ email, otp, password })`.
- Length rules and Have I Been Pwned apply. A refused password does not spend the code.
- `revokeSessionsOnPasswordReset` and the transaction behavior are the same as the link reset. An account with no password gets one, and an unverified address is marked verified.

## Change the address

Off by default: `changeEmail: { enabled: true }`. `authClient.emailOtp.requestEmailChange({ newEmail })` sends a code to the new address, then `authClient.emailOtp.changeEmail({ newEmail, otp })`. Without `verifyCurrentEmail: true` the request needs a fresh session (`SESSION_NOT_FRESH`); with it, pass an `email-verification` code sent to the current address as `otp` and any live session may ask.

## Options

| Option | Default | Notes |
| --- | --- | --- |
| `otpLength` | 6 | |
| `expiresIn` | 300 s | |
| `allowedAttempts` | 3 | Then the code is void: 403 `TOO_MANY_ATTEMPTS`; request a new one. |
| `resendStrategy` | `"rotate"` | `"reuse"` resends the live code and extends it; falls back to rotate when codes are hashed. |
| `storeOTP` | `"plain"` | `"hashed"`, `"encrypted"`, or custom `{ hash }` / `{ encrypt, decrypt }`. Prefer hashed or encrypted in production. |
| `disableSignUp` | `false` | |
| `sendVerificationOnSignUp` | `false` | |
| `generateOTP` | random digits | |
| `rateLimit` | `{ window: 60, max: 3 }` | Applies to each plugin endpoint, including `/sign-in/email-otp` and `/email-otp/renew-session`. |

Error codes (`EMAIL_OTP_ERROR_CODES`): `OTP_EXPIRED`, `INVALID_OTP`, `TOO_MANY_ATTEMPTS`, `INVALID_OTP_TYPE`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE`, `OTP_VERIFICATION_FAILED`, among others.

## Testing

Pass `emailOTPClient()` in `clientOptions.plugins` of `getTestInstance()`. Capture codes by pushing `otp` from `sendVerificationOTP` into an array keyed by `type`. The test instance already turns the rate limiter off; mind `allowedAttempts` when a test sends several wrong codes. Existing patterns: `packages/entro-auth/src/plugins/email-otp/email-otp.renew-session.test.ts` and `packages/entro-auth/src/plugins/email-otp/email-otp.attempts.test.ts`.
