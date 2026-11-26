# Passwords: custom hashing, the set-password route, Have I Been Pwned

Part of the `entro-auth-email-password` skill. Sources: `docs/content/docs/authentication/email-password.mdx`, `docs/content/docs/concepts/users-accounts.mdx`, `docs/content/docs/plugins/have-i-been-pwned.mdx`, `packages/entro-auth/src/api/routes/update-user.ts`, `packages/entro-auth/src/plugins/haveibeenpwned/index.ts`.

## Custom hashing and migrating hashes

`emailAndPassword.password` takes two functions. Both replace the default scrypt everywhere a password is hashed or checked (sign-up, sign-in, change, set, reset, `renewSession`):

```ts
emailAndPassword: {
  enabled: true,
  password: {
    hash: async (password: string): Promise<string> => { /* ... */ },
    verify: async ({ hash, password }: { hash: string; password: string }): Promise<boolean> => { /* ... */ },
  },
},
```

The default functions are exported as `hashPassword` and `verifyPassword` from `@entro314labs/entro-auth/crypto`. They use `node:crypto` scrypt on Node, Bun and Deno and a pure-JS scrypt elsewhere (`packages/entro-auth/src/crypto/password.ts`).

### Accepting imported hashes

When users are imported from another system, keep hashing new passwords with the default and teach `verify` to recognize the old format:

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { hashPassword, verifyPassword } from "@entro314labs/entro-auth/crypto";
import { isLegacyHash, verifyLegacyHash } from "./legacy-hash"; // your code for the old format

export const auth = entroAuth({
  emailAndPassword: {
    enabled: true,
    password: {
      hash: hashPassword,
      verify: async ({ hash, password }) =>
        isLegacyHash(hash) ? verifyLegacyHash(hash, password) : verifyPassword({ hash, password }),
    },
  },
});
```

- Import each hash into the `password` column of an `account` row with `providerId: "credential"` and `accountId` equal to the user id. That is the shape sign-up writes (`packages/entro-auth/src/api/routes/sign-up.ts`), and sign-in looks up exactly that row.
- No re-hash-on-sign-in step exists in `packages/entro-auth/src` (searched). An old hash stays until the user changes or resets the password, so keep the legacy branch in `verify` until every imported hash is gone, or ask users to reset.
- The legacy verifier must run on every runtime you deploy to (Node, Bun, Deno, Cloudflare Workers). Prefer a pure-JS or WebCrypto implementation.
- Switching the algorithm for **all** users (for example to Argon2id) breaks every existing scrypt hash unless `verify` still accepts them, as above.

## Set-password route

`setPassword` adds a password to an account that has none (signed up through a provider, a passkey, a magic link or email OTP). It is server-only on purpose: over HTTP, a stolen session alone could add a credential (`docs/content/docs/concepts/users-accounts.mdx`; pinned by `packages/entro-auth/src/api/server-only-endpoints.test.ts`). The endpoint checks for a live session only, not a fresh one, so your route must:

1. read the session from the request headers;
2. check that it signed in recently (`session.createdAt` against your own limit), or ask for another proof;
3. call `auth.api.setPassword` with the same headers.

A framework-neutral handler (standard `Request` / `Response`; mount it wherever your framework puts routes, for example at `/api/account/set-password`):

```ts
import { isAPIError } from "@entro314labs/entro-auth/api";
import { auth } from "./auth";

const RECENT_SIGN_IN_MS = 10 * 60 * 1000;

export async function setPasswordRoute(request: Request): Promise<Response> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
  }
  const signedInAt = new Date(session.session.createdAt).getTime();
  if (Date.now() - signedInAt > RECENT_SIGN_IN_MS) {
    return Response.json({ code: "SESSION_NOT_FRESH" }, { status: 403 });
  }
  const body: unknown = await request.json().catch(() => null);
  const newPassword =
    typeof body === "object" && body !== null && "newPassword" in body && typeof body.newPassword === "string"
      ? body.newPassword
      : null;
  if (!newPassword) {
    return Response.json({ code: "INVALID_PASSWORD" }, { status: 400 });
  }
  try {
    await auth.api.setPassword({ body: { newPassword }, headers: request.headers });
  } catch (error) {
    if (isAPIError(error)) {
      // PASSWORD_ALREADY_SET, PASSWORD_TOO_SHORT, PASSWORD_TOO_LONG, ...
      return Response.json(error.body, { status: error.statusCode });
    }
    throw error;
  }
  return Response.json({ status: true });
}
```

- When the check fails, let the user prove themselves and come back. The session is renewed in place: its `createdAt` moves to now and it gets a new token. An account without a password renews with an emailed code (`authClient.emailOtp.renewSession({ otp })`, see [email-otp.md](email-otp.md#renew-the-session)). An account with two-factor on checks a second-factor code instead.
- Accounts that already have a password get `PASSWORD_ALREADY_SET`; they use `changePassword`.
- The built-in rate limiter only sees requests to the auth handler, so it does not cover this route. Limit it yourself, or put it behind the platform's rate limiting.
- Have I Been Pwned does not check this call (see below); call `isPasswordCompromised` in the route if you use that plugin.
- The alternative that needs no route: send the user through password reset. A reset creates the credential row when it is missing.

## Have I Been Pwned

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { haveIBeenPwned } from "@entro314labs/entro-auth/plugins";

export const auth = entroAuth({
  emailAndPassword: { enabled: true },
  plugins: [
    haveIBeenPwned({
      enabled: true, // set false to skip the check, e.g. in tests
      customPasswordCompromisedMessage: "Choose a password that has not appeared in a breach.",
    }),
  ],
});
```

- A breached password is refused with 400 `PASSWORD_COMPROMISED`. Only the first five characters of the password's SHA-1 hash leave the server (k-anonymity range query).
- It wraps the password hash function and checks only on its paths. The default list, from the source (the docs page does not list it): `/sign-up/email`, `/change-password`, `/reset-password`, `/email-otp/reset-password`, `/phone-number/reset-password`, `/admin/create-user`, `/admin/set-user-password`. The `paths` option replaces the list.
- Server-only endpoints such as `setPassword` have no path, so the path check should skip them. Not verified: this is read from the source (`createAuthEndpoint.serverOnly` creates a pathless endpoint) and no test covers it. Check manually in your own route either way:
  ```ts
  import { isPasswordCompromised } from "@entro314labs/entro-auth/plugins/haveibeenpwned";

  if (await isPasswordCompromised(newPassword)) {
    return Response.json({ code: "PASSWORD_COMPROMISED" }, { status: 400 });
  }
  ```
- If the service cannot be reached, the request fails with a 500 instead of letting the password through. A reset or email OTP reset refused this way leaves the token or code usable.
- The check makes a network call. Turn it off in unit tests unless the test is about it.
