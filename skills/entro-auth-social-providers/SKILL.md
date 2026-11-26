---
name: entro-auth-social-providers
description: Add, configure, verify and debug OAuth/social sign-in in an app that uses Entro Auth (@entro314labs/entro-auth). Covers socialProviders config, the callback URL and baseURL, sign-up control (disableImplicitSignUp, requestSignUp), account linking rules and linkSocial, providers on accounts with two-factor on (PROVIDER_NOT_LINKED), ID-token sign-in for native apps and Expo, error URLs and codes, a verify ladder, secret handling, and full operator setup for Google and Sign in with Apple. Use when the user mentions social login, OAuth, "Sign in with Google", "Sign in with Apple", signIn.social, linkSocial, redirect_uri_mismatch, invalid_client, account_not_linked, a .p8 key, a Services ID, or a Google OAuth client with Entro Auth.
---

# Entro Auth: social providers

Source of truth: `docs/content/docs/concepts/oauth.mdx`, `docs/content/docs/concepts/users-accounts.mdx` (account linking), the provider pages under `docs/content/docs/authentication/`, and the code in `packages/entro-auth/src/oauth2/`, `packages/entro-auth/src/api/routes/sign-in.ts` and `packages/core/src/social-providers/`. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`. This skill describes `1.8`.

Operator recipes:
- Google: [references/google.md](references/google.md) (web client), and [references/google-native-and-fastlane.md](references/google-native-and-fastlane.md) (Android and iOS clients, and where fastlane fits).
- Apple: [references/apple.md](references/apple.md) (portal, with the optional `asc` CLI), and [references/apple-without-asc.md](references/apple-without-asc.md) (portal only, with fastlane for the App ID step).
- Buttons, brand assets and legal pages: [references/branding-and-legal.md](references/branding-and-legal.md).

## Setup

1. Set the base URL. Pass `baseURL` or set `ENTRO_AUTH_URL`. Without it the origin is inferred from the request, and the callback URL sent to the provider can come out wrong (for example `localhost` in production). The callback URL is `<baseURL>/api/auth/callback/<id>`, for example `https://example.com/api/auth/callback/google`. A different `basePath`, a path inside `baseURL`, or a provider's `redirectURI` option changes it; register exactly what the server sends.
2. Server config:
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";

   export const auth = entroAuth({
     baseURL: process.env.ENTRO_AUTH_URL,
     socialProviders: {
       google: {
         clientId: process.env.GOOGLE_CLIENT_ID as string,
         clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
       },
       apple: {
         clientId: process.env.APPLE_CLIENT_ID as string, // the Services ID
         signingKey: {
           teamId: process.env.APPLE_TEAM_ID as string,
           keyId: process.env.APPLE_KEY_ID as string,
           privateKey: process.env.APPLE_PRIVATE_KEY as string, // contents of the .p8
         },
       },
     },
     trustedOrigins: ["https://appleid.apple.com"], // Apple posts the callback from there
   });
   ```
   With `signingKey`, Entro Auth signs Apple's client secret itself and signs a new one before the old one ends; no `clientSecret` is needed. A key whose line breaks are stored as `\n` is accepted (`packages/core/src/social-providers/apple.ts`).
3. Client:
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/client";

   export const authClient = createAuthClient();

   await authClient.signIn.social({
     provider: "google",
     callbackURL: "/dashboard",
     newUserCallbackURL: "/welcome", // optional: first sign-in only
     errorCallbackURL: "/sign-in", // where ?error=<code> lands
   });
   ```
   These URLs must be on a trusted origin, or the call fails with 403 (`Invalid callbackURL`).
4. Register the callback URL with the provider. Google takes one per origin, including the local origin with its exact port. Apple accepts only HTTPS on a real domain, never `localhost`.
5. Run the [verify ladder](#verify-your-setup) below.

## Who may sign up
- `disableImplicitSignUp: true` on a provider: a first sign-in creates no user unless the call passes `requestSignUp: true`. Existing users still sign in. The refusal is `signup_disabled` on the error URL.
- `disableSignUp: true` on a provider: no new users from that provider at all.
- `requireEmailVerification: true` on a provider (off by default): a provider email marked unverified gets no session (`email_not_verified`, or 403 `EMAIL_NOT_VERIFIED` for ID tokens). Only turn it on for providers whose `email_verified` is trustworthy; see the table in `docs/content/docs/concepts/oauth.mdx`.
- `user.validateUserInfo` rejects an identity before a user is created, linked or signed in (domain allow-lists and similar).

## Account linking
A provider sign-in whose email matches an existing user links the provider to that user only when **all** of these hold (`packages/entro-auth/src/oauth2/link-account.ts`):
- the provider marks the email verified, or the provider is in `account.accountLinking.trustedProviders`;
- the local user has `emailVerified: true` (`requireLocalEmailVerified`, default `true`). Rows you inserted yourself (imports, migrations) need it set;
- `accountLinking.enabled` is not `false` and `disableImplicitLinking` is not `true`.

Otherwise the sign-in is refused with `account_not_linked`. No second user is created. The email is matched lowercased.

Linking on purpose, from a signed-in session:
- `authClient.linkSocial({ provider, callbackURL, errorCallbackURL, scopes })`, or `auth.api.linkSocialAccount({ body, headers })` on the server.
- It needs a **fresh session** (`session.freshAge`). An older one gets `SESSION_NOT_FRESH` (403); have the user sign in again.
- `linkSocial` with the same provider and more `scopes` is how to ask for more access later.
- Linking a provider whose email differs from the user's needs `allowDifferentEmails: true`.
- `trustedProviders` links without a verified provider email. That raises the risk of account takeover; add a provider only when its email is trustworthy.

## Providers on accounts with two-factor on
- With the `twoFactor` plugin (default `enforceOn: "all"`), a provider that is **not yet linked** is never linked implicitly to an account with two-factor on. The sign-in is refused with `PROVIDER_NOT_LINKED` (403): `error=PROVIDER_NOT_LINKED` on the error URL, or JSON for ID-token sign-in. Under `enforceOn: "credentials"` linking works as above.
- The user signs in another way, passes the second step, then calls `linkSocial`. **Don't add `/link-social` to `disabledPaths`** in an app with both two-factor and providers, or those users can never add a provider.
- A linked provider signs in and is then held for the second step: the redirect gets `twoFactorRedirect=true` added, and that page must work signed out. See the `entro-auth-two-factor` skill.

## ID-token sign-in (native apps)
The app signs in with the platform SDK and hands Entro Auth the ID token. No redirect happens:
```ts
await authClient.signIn.social({
  provider: "apple", // or "google"
  idToken: { token: idTokenFromSdk, nonce: rawNonce, accessToken },
});
```
- The token's `aud` must be one the server accepts.
  - **Apple**: `audience` is used if set, else `appBundleIdentifier` (and then **only** it), else every `clientId` entry (`packages/core/src/social-providers/apple.ts`). To accept both the web Services ID and the app's bundle ID, use `clientId: [servicesId, bundleId]` or `audience: [...]`. Setting only `appBundleIdentifier` stops ID tokens issued for the Services ID from verifying in ID-token sign-in. The redirect flow is not affected: its callback decodes the token from the code exchange without this audience check (`getUserInfo` uses `decodeJwt`).
  - **Google**: each platform has its own client ID; pass `clientId: [web, ios, android]`. The first entry, with the one `clientSecret`, drives the redirect flow.
- Apple gives the user's name only on first authorization. Pass it as `idToken.user` from the native result, or it is lost.
- `requireIssuedIdTokenNonce: true` binds each token to a nonce from `authClient.idToken.nonce({ provider })` (`/id-token/nonce`). Turn it on only when every client can pass a nonce to the SDK. For Apple, send the SHA-256 hex of the nonce to Apple and the raw nonce to Entro Auth.
- `linkSocial` accepts `idToken` too, for linking from a native session.

## Expo
- Server: `expo()` from `@entro314labs/entro-auth-expo` in `plugins`, and the app scheme in `trustedOrigins` (for example `"myapp://"`; `exp://` patterns in development only).
- Client: `expoClient({ scheme, storage })` from `@entro314labs/entro-auth-expo/client`, in `createAuthClient` from `@entro314labs/entro-auth/react`.
- A relative `callbackURL` or `errorCallbackURL` is turned into a deep link. On native, `signIn.social` does not navigate; handle navigation after it resolves.
- With two-factor on, `signIn.social` resolves with `twoFactorRedirect: true` in `data`.
- For the native sheets, use ID-token sign-in as above. Details: `docs/content/docs/integrations/expo.mdx`.

## Errors
Redirect flows land on `errorCallbackURL`, else `onAPIError.errorURL`, else `<baseURL>/error` (by default `/api/auth/error`), with `?error=<code>` and sometimes `error_description`.

| Code | Where | Meaning |
| --- | --- | --- |
| `account_not_linked` | error URL | Same email exists; the link conditions above failed. |
| `PROVIDER_NOT_LINKED` | error URL, or 403 JSON | Two-factor is on; link from a session with `linkSocial`. |
| `signup_disabled` | error URL | `disableImplicitSignUp` without `requestSignUp`, or `disableSignUp`. |
| `email_not_found` | error URL | Provider returned no email; see placeholder emails in `docs/content/docs/concepts/oauth.mdx`. |
| `email_not_verified` | error URL | `requireEmailVerification` refused it. |
| `state_mismatch`, `state_invalid` | error URL | The state cookie or stored state is missing or doesn't match: another browser, blocked cookies, an expired flow, or mixed server versions. |
| `state_not_found` | error URL | The callback arrived without a `state` parameter. |
| `invalid_code` | error URL | The code exchange failed: wrong secret or Apple key, or a reused code. |
| `OAUTH_LINK_ERROR` | 401 JSON, ID token | Message says why (`account not linked`, `signup disabled`). |
| `INVALID_TOKEN` | 401 JSON, ID token | Signature, issuer, `aud` or expiry check failed. |

Each redirect code has a page at `docs/content/docs/reference/errors/<code>.mdx`. Handle `account_not_linked` and `PROVIDER_NOT_LINKED` separately. The first means "sign in the way you did before"; the second means "sign in, pass two-factor, then link".

## Buttons, brand assets and legal pages
Every provider button, for Apple, Google and every other social or SSO provider, follows that provider's own guidelines (Apple's Human Interface Guidelines, Google's branding guidelines, and the equivalent page for each other provider), **adapted to the app's design system**:
- Inside the room each provider leaves, use the app's own font, corner radius, spacing and states.
- Never redraw anything the provider fixes: use its **official logo assets** unmodified, an approved title ("Sign in with / Sign up with / Continue with <Provider>"), its logo and text colours, and its logo padding.
- Give every provider button the same size and visual weight. Apple and Google both forbid making theirs smaller or less prominent than the others.
- Link the privacy policy and terms on the sign-in and sign-up pages. Use the same URLs as on the provider's consent screen (Google requires them to match). Follow the provider's data rules, such as Apple's private relay addresses.

[references/branding-and-legal.md](references/branding-and-legal.md) has the fixed and adjustable parts for Apple and Google, where to get each asset, the legal requirements, and a pre-ship checklist.

## Verify your setup
Run these in order. Each passing step proves **only** its own part. Don't report the setup as working until step 4 passes.
1. **Provider configured.** `POST /api/auth/sign-in/social` with `{"provider":"apple","disableRedirect":true}` does not answer 404 `PROVIDER_NOT_FOUND`, and the server does not throw `CLIENT_ID_AND_SECRET_REQUIRED` (no secret and no `signingKey`). Proves the running server loaded the provider. If your UI decides at build time which buttons to show, redeploy after changing provider env.
2. **Authorize URL.** The response `url` has the expected `client_id` and `redirect_uri` (`<baseURL>/api/auth/callback/<id>`). Proves the client ID and base URL the server uses. It does not prove the provider accepts them.
3. **Provider page.** Open that URL in a browser. You see the provider's sign-in page, not `redirect_uri_mismatch` (Google) or `invalid_client` (Apple). Proves the client ID and callback URL are registered with the provider. It does not prove the secret or key: those are used only in the code exchange after the user signs in.
4. **Real sign-in.** Sign in with a real account and land on `callbackURL` with a session. Only this proves the client secret, or for Apple the key, Team ID and Key ID. Apple needs a deployed HTTPS domain, or a tunnel domain added to the Services ID.
5. **Existing user.** Sign in with a provider whose verified email matches an existing user. Expect a link (or `account_not_linked` if your rules forbid it), not a second user.
6. **Native.** ID-token sign-in from a device build returns `token` and `user`. Proves the native audience (bundle ID or platform client ID).

## Secret handling
- Never print secret values: no `cat`, `echo` or `env` of a client secret or private key, and no `.p8` contents in chat, logs, diffs or commit messages. Check a value by its length, never by showing it.
- Read key files by path. Load them into the host env from the file, not by pasting. In a shell, `APPLE_PRIVATE_KEY="$(cat <path-to>/AuthKey_<KEY_ID>.p8)"` captures the value without printing it. For a hosting CLI, pipe the file into its env command (for example `vercel env add APPLE_PRIVATE_KEY production < <path>`; not verified).
- Keep credentials outside git worktrees: in the host env, a secret manager, or a mode-600 file in a directory outside the repo. Deleting a worktree deletes its `.env.local`, and some hosts can't show a sensitive value again once stored.
- Download the Google client JSON instead of copying the secret into chat. Store the Apple `.p8` with mode 600 as soon as it is downloaded: it downloads only once.
- Never commit `.env` files or `.p8` files. Use placeholders (`<TEAM_ID>`, `com.example.app`) in docs and tests.

## Other providers
Each has a page at `docs/content/docs/authentication/<id>.mdx`: atlassian, cloudflare, cognito, discord, dropbox, facebook, figma, github, gitlab, huggingface, kakao, kick, line, linear, linkedin, microsoft, naver, notion, paybin, paypal, polar, railway, reddit, roblox, salesforce, slack, spotify, tiktok, twitch, twitter, vercel, vk, wechat, zoom. Each goes under `socialProviders`, and each page lists its own options (TikTok, for example, takes `clientKey` in place of `clientId`). For a provider that isn't built in, use the Generic OAuth plugin: `docs/content/docs/authentication/other-social-providers.mdx`.

## Common mistakes
- `baseURL` unset or pointing at another environment, so the `redirect_uri` doesn't match what is registered.
- Registering `http://localhost:3000/...` when the dev server runs on another port.
- Treating step 2 or 3 of the ladder as proof that sign-in works.
- Apple: a Services ID, key and App ID on different teams, or an App Store Connect API key used as the Sign in with Apple key. See [references/apple.md](references/apple.md).
- Forgetting `https://appleid.apple.com` in `trustedOrigins`.
- Imported users with `emailVerified: false`, so their first provider sign-in ends in `account_not_linked`.
- Disabling `/link-social` in an app with two-factor on.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test`, and pass client plugins in `clientOptions.plugins`.
- URL shape: configure a provider with test values, call `client.signIn.social({ provider, disableRedirect: true })`, and assert `client_id` and `redirect_uri` in the returned `url`.
- Callback flow: mock the provider's token endpoint (the repo uses `msw`), then request the callback route with the `state` from the authorize URL and the state cookie. `packages/entro-auth/src/api/routes/account.test.ts` does this for Google.
- For a linking or two-factor regression, assert something only that path produces: the provider's `account` row, or the `error` code on the redirect.

## Not verified
- The hosting-CLI env command in "Secret handling".
- Items in the references marked "asserted", "not tested" or "not verified".
