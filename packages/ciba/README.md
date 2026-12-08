# @entro314labs/entro-auth-ciba

OpenID Connect Client-Initiated Backchannel Authentication (CIBA) for `@entro314labs/entro-auth-oauth-provider`.

- Adds `POST /oauth2/bc-authorize` for decoupled authentication where the user approves on their own device.
- Supports the `poll` and `ping` delivery modes, plus server-side completion via `completeCibaRequest`.
- Requires `oauthProvider()` and `jwt()`.

```bash
pnpm add @entro314labs/entro-auth-ciba
```

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { jwt } from "@entro314labs/entro-auth/plugins";
import { ciba } from "@entro314labs/entro-auth-ciba";
import { oauthProvider } from "@entro314labs/entro-auth-oauth-provider";

export const auth = entroAuth({
  plugins: [
    jwt(),
    oauthProvider({
      loginPage: "/sign-in",
      consentPage: "/consent",
    }),
    ciba({
      sendNotification: async ({ user, approvalUrl }) => {
        // send the approval link to the user's device
      },
    }),
  ],
});
```

Documentation: [CIBA plugin](https://auth.entro314.com/docs/plugins/ciba).
