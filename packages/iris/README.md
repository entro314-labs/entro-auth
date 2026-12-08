# @entro314labs/entro-auth-iris

Handlers that connect an Entro Auth client to the [Iris UI](https://irisui.dev) auth blocks. Iris UI is a component registry: you copy its blocks into your app, and they take async handlers without knowing the backend. This package supplies those handlers for `SignIn`, `LoginCentered`, `SignupForm`, `ResetPassword`, `AccountProfile`, `AccountSecurity`, `OrganizationMembers` and `OrganizationSwitcher`.

- `signInHandlers`, `secondFactorFromRedirect`: `SignIn` and `LoginCentered`
- `signUpHandlers`: `SignupForm`, including `credential: "passkey"`
- `resetPasswordHandlers`: `ResetPassword`
- `loadAccountProfile`, `accountProfileHandlers`: `AccountProfile`
- `loadAccountSecurity`, `accountSecurityHandlers`: `AccountSecurity`
- `loadOrganizationMembers`, `organizationMembersHandlers`: `OrganizationMembers`
- `loadOrganizations`, `organizationSwitcherHandlers`: `OrganizationSwitcher`
- `waitlistHandlers`, `openInvitation`: `Waitlist`

## Install

Add the blocks you use with the shadcn CLI, then the handlers from npm:

```bash
npx shadcn@latest add https://irisui.dev/r/sign-in.json
npm install @entro314labs/entro-auth-iris
```

## Example

Name the sign-in methods your server has set up. The block offers those and no others. Each method needs its server plugin and client plugin, as the docs list.

```tsx
// app/sign-in/page.tsx
"use client";

import { signInHandlers } from "@entro314labs/entro-auth-iris";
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

[Iris UI integration](https://auth.entro314.com/docs/integrations/iris-ui): every block, its handlers, two-factor, account and organization pages, and errors.

## License

MIT
