# @entro314labs/entro-auth-ciba

Client-Initiated Backchannel Authentication (CIBA) for Entro Auth. A client names a user, your server sends that user a link, the user approves on their own device, and the client collects tokens. The client never redirects the user and never sees their credentials. Use it for an agent or backend job that needs a person's approval, a support tool, or a terminal that should not collect credentials.

The plugin extends [`@entro314labs/entro-auth-oauth-provider`](https://auth.entro314.com/docs/plugins/oauth-provider) and requires `oauthProvider()` and `jwt()`. It supports the poll and ping delivery modes.

## Install

```bash
npm install @entro314labs/entro-auth @entro314labs/entro-auth-oauth-provider @entro314labs/entro-auth-ciba
```

## Example

Add `ciba()` after `oauthProvider()` and `jwt()`. `sendNotification` sends the user the link, and `resultPage` is where they land after deciding.

```ts
// auth.ts
import { entroAuth } from "@entro314labs/entro-auth";
import { jwt } from "@entro314labs/entro-auth/plugins";
import { oauthProvider } from "@entro314labs/entro-auth-oauth-provider";
import { ciba } from "@entro314labs/entro-auth-ciba";

export const auth = entroAuth({
  disabledPaths: ["/token"],
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    oauthProvider({
      loginPage: "/login",
      consentPage: "/consent",
      scopes: ["openid", "profile", "email"],
    }),
    ciba({
      resultPage: "/ciba",
      sendNotification: async ({ user, clientName, bindingMessage, url }) => {
        if (!url) return; // absent only with approvalPage: false
        // sendEmail is your own mail function.
        await sendEmail({
          to: user.email,
          subject: `${clientName ?? "An application"} wants to act for you`,
          text: `${bindingMessage ?? ""}\nReview the request: ${url}`,
        });
      },
    }),
  ],
});
```

The plugin adds a `cibaRequest` model. Run `npx @entro314labs/entro-auth-cli@latest migrate`, or `generate` and apply the schema with your ORM.

## Documentation

[CIBA plugin](https://auth.entro314.com/docs/plugins/ciba): registering clients, requesting tokens, ping mode, the consent and result pages, options, errors and current limitations.

## License

MIT
