# @entro314labs/entro-auth-iris

Typed client handlers that connect [Iris UI](https://irisui.dev) authentication, account and organization blocks to an Entro Auth client.

- `signInHandlers`, `secondFactorFromRedirect` — `SignIn` and `LoginCentered` blocks
- `signUpHandlers` — `SignupForm` block, including `credential: "passkey"`
- `resetPasswordHandlers` — `ResetPassword` block
- `loadAccountProfile`, `accountProfileHandlers` — `AccountProfile` block
- `loadAccountSecurity`, `accountSecurityHandlers` — `AccountSecurity` block
- `loadOrganizationMembers`, `organizationMembersHandlers` — `OrganizationMembers` block
- `loadOrganizations`, `organizationSwitcherHandlers` — `OrganizationSwitcher` block
- `waitlistHandlers`, `openInvitation` — `Waitlist` block

```bash
pnpm add @entro314labs/entro-auth-iris
```

```tsx
"use client";

import { signInHandlers } from "@entro314labs/entro-auth-iris";
import { SignIn } from "@/components/iris/blocks/sign-in/sign-in";
import { authClient } from "@/lib/auth-client";

const handlers = signInHandlers(authClient, {
  methods: ["password", "email-code", "passkey", "social"],
  resetPasswordURL: "/reset-password",
  callbackURL: "/dashboard",
  errorCallbackURL: "/sign-in",
});

export default function SignInPage() {
  return (
    <SignIn
      {...handlers}
      providers={["Google", "GitHub"]}
      onSignIn={() => location.assign("/dashboard")}
    />
  );
}
```

Documentation: [Iris UI Integration](https://auth.entro314.com/docs/integrations/iris-ui).
