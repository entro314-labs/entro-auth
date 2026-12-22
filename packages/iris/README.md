# @entro-auth/iris

Handlers that connect an Entro Auth client to the [Iris UI](https://irisui.dev) auth blocks. Iris UI is a component registry: you copy its blocks into your app, and they take async handlers without knowing the backend. This package supplies those handlers for `SignIn`, `LoginCentered`, `SignupForm`, `ResetPassword`, `AccountProfile`, `AccountSecurity`, `OrganizationMembers`, `OrganizationSwitcher`, `SsoConnections`, `ScimTokens` and `AuditLog`.

- `signInHandlers`, `secondFactorFromRedirect`: `SignIn` and `LoginCentered`
- `signUpHandlers`: `SignupForm`, including `credential: "passkey"`
- `resetPasswordHandlers`: `ResetPassword`
- `loadAccountProfile`, `accountProfileHandlers`: `AccountProfile`
- `loadAccountSecurity`, `accountSecurityHandlers`: `AccountSecurity`
- `loadOrganizationMembers`, `organizationMembersHandlers`: `OrganizationMembers`
- `loadOrganizations`, `organizationSwitcherHandlers`: `OrganizationSwitcher`
- `waitlistHandlers`, `openInvitation`: `Waitlist`
- `loadSsoConnections`, `ssoConnectionsHandlers`: `SsoConnections`, with `ssoClient`
- `loadScimTokens`, `scimTokensHandlers`: `ScimTokens`, on the server with `auth.api` and `scim({ managedConnections })`
- `auditLogHandlers`, `auditLogEventTypes`: `AuditLog`, with `auditLogClient`

## Admin blocks

The three admin blocks are for an organization's owners and administrators.

```tsx
// SSO: the app's own addresses are made from your auth server's base URL.
const options = { organizationId, baseURL: "https://app.example.com/api/auth", domainVerification: true, onChange: reload };
const data = await loadSsoConnections(authClient, options);
<SsoConnections {...data} {...ssoConnectionsHandlers(authClient, options)} />;

// Audit log: the block reads it itself, as the reader may see it.
<AuditLog {...auditLogHandlers(authClient, { organizationId })} />;
```

`scimTokensHandlers(auth.api, { provisioningDomainId, actorId, baseURL })` calls the server-only SCIM catalog: run it behind a route or server action that has checked the person may manage the organization. A refusal about one field of a form is thrown as a `FieldError` (`fieldError(field, message)`), which the blocks show under that field.

## Install

Add the blocks you use with the shadcn CLI, then the handlers from npm:

```bash
npx shadcn@latest add https://irisui.dev/r/sign-in.json
npm install @entro-auth/iris
```

## Example

Name the sign-in methods your server has set up. The block offers those and no others. Each method needs its server plugin and client plugin, as the docs list.

```tsx
// app/sign-in/page.tsx
"use client";

import { signInHandlers } from "@entro-auth/iris";
import { SignIn } from "@/components/iris/blocks/sign-in/sign-in";
import { authClient } from "@/lib/auth-client";

const handlers = signInHandlers(authClient, {
  methods: ["password", "email-code", "social"],
  resetPasswordURL: "/reset-password",
  callbackURL: "/dashboard",
  errorCallbackURL: "/sign-in",
});

export default function SignInPage() {
  return (
    <SignIn
      {...handlers}
      providers={["Google", "Facebook"]}
      onSignIn={() => location.assign("/dashboard")}
    />
  );
}
```

## Documentation

[Iris UI integration](https://entroauth.com/docs/integrations/iris-ui): every block, its handlers, two-factor, account and organization pages, and errors.

## License

MIT
