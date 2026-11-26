# Account linking and provider sign-up

Source: `docs/content/docs/concepts/users-accounts.mdx`, `docs/content/docs/concepts/oauth.mdx`, `docs/content/docs/reference/options.mdx`, and the code in `packages/entro-auth/src/oauth2/link-account.ts`.

## What happens on a provider sign-in

The provider returns an account ID and an email.

1. **The provider account is already linked** to a user: that user is signed in. The stored tokens are updated unless `account.updateAccountOnSignIn` is `false`.
2. **No user has that email**: a user is created, unless sign-up is off for the provider (`disableSignUp`, or `disableImplicitSignUp` without `requestSignUp: true`). Then the sign-in fails with `signup_disabled`.
3. **A user with that email exists but the provider account is not linked** (implicit linking). It is linked only when **all** of these hold:
   - the provider reported the email as verified, **or** the provider is in `accountLinking.trustedProviders`;
   - the local user's email is verified (`accountLinking.requireLocalEmailVerified`, default `true`);
   - `accountLinking.enabled` is not `false`;
   - `accountLinking.disableImplicitLinking` is not `true`.

   Otherwise nothing is written, and the callback redirects to the error URL with `error=account_not_linked` (`docs/content/docs/reference/errors/account_not_linked.mdx`).
4. **The account has two-factor on** and provider sign-ins are held to the second step (the default `enforceOn: "all"`): an unlinked provider is never linked implicitly. The sign-in is refused with `PROVIDER_NOT_LINKED` (403). The user signs in another way, passes the second step, and calls `linkSocial`.

`trustedProviders` waives only the provider-verified condition. The local email must still be verified.
Keep `requireLocalEmailVerified` at its default. The code marks the option for removal (the gate becomes unconditional). Without it, someone who registers an unverified account with another person's email first gets that person's later provider sign-in linked into the account they control.

Only add a provider to `trustedProviders` when it verifies email addresses itself. A provider that lets users claim any address, listed there, can take over accounts.

## Explicit linking

`authClient.linkSocial({ provider })` (`/link-social`) links a provider to the signed-in user.
- Needs a fresh session (`session.freshAge`), as `/unlink-account` does. A request for more scopes on an already linked provider goes through it too.
- The provider's email must match the user's, unless `accountLinking.allowDifferentEmails: true`.
- With a server-side session store, the session that started the link must still be live when the provider returns.
- Keep `/link-social` out of `disabledPaths` in an app with two-factor and providers. It is the only way such users add a provider.
- `unlinkAccount` refuses to remove the last account unless `allowUnlinkingAll: true`.
- `updateUserInfoOnLink: true` copies `name`, `image` and allowed mapped fields onto the user. `email` and `emailVerified` never change on a link.

## Options that tighten provider sign-in

```ts
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({
	account: {
		encryptOAuthTokens: true,
		accountLinking: {
			disableImplicitLinking: true,
		},
	},
	socialProviders: {
		google: {
			clientId: process.env.GOOGLE_CLIENT_ID ?? "",
			clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
			requireEmailVerification: true,
			disableImplicitSignUp: true,
		},
	},
});
```

- `disableImplicitLinking: true`: a same-email provider sign-in for an existing user is refused with `account_not_linked`, even for a verified email or a trusted provider. New users can still sign up with the provider, and signed-in users can still call `linkSocial`. Use it when users should link from a settings page.
- `requireEmailVerification` (per provider, default `false`): when the provider reports the email unverified, the user and account are still created or linked, but no session is issued. The callback redirects with `error=email_not_verified`. ID-token sign-in answers 403 `EMAIL_NOT_VERIFIED`. A verification email goes out per `emailVerification` (`sendOnSignUp` for new users, `sendOnSignIn` for returning ones), so configure `sendVerificationEmail`. It checks the local user's verification state, so a user verified another way keeps access. It is independent of `emailAndPassword.requireEmailVerification`. Enable it only for providers that report a reliable `email_verified`: some always report unverified, which would block every sign-in.
- `disableImplicitSignUp` (per provider): new users are created only when the client asks with `authClient.signIn.social({ provider, requestSignUp: true })`. Existing users still sign in.
- `disableSignUp` (per provider): no new users from that provider.
- `requireIssuedIdTokenNonce` (per provider): ID-token sign-in and linking need a nonce from `/id-token/nonce`. Without it, a reused ID token cannot be told apart from a fresh one. Enable it only when every client can pass the nonce to the provider's SDK.
- A custom `verifyIdToken` replaces signature, issuer, audience and time checks. Your function must do them all.
- Keep security-sensitive user fields (roles, bans, flags) at `input: false`. `mapProfileToUser` and `getAccountFields` output is treated as provider input.
- Enforce a provider claim that decides who may sign in (such as a workspace domain) before sign-in completes: with a provider option such as Google's `hd`, or in `getUserInfo` returning `null`. An after-hook is too late, since a session may already exist.

## SSO

`trustedProviders` does not apply to SSO providers. SSO links an existing user only from a verified domain (or `resolveUser`), and also requires the local email to be verified. See `docs/content/docs/plugins/sso/provisioning.mdx`.

## Testing

Driving a provider sign-in in a test needs a mocked provider. Copy the setup from `packages/entro-auth/src/oauth2/link-account.test.ts` or `packages/entro-auth/src/social.test.ts`, which cover `requireLocalEmailVerified`. Cover both sides of each rule. An existing user with an unverified email: the provider sign-in redirects with `error=account_not_linked`, and no account row exists for the provider. The same user once verified: the sign-in links, and the account row points at the user's ID.
