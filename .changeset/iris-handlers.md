---
"@entro-auth/iris": minor
---

Add `@entro-auth/iris`, the handlers that run the Iris UI auth blocks on an Entro Auth client. `signInHandlers(client, { methods })` returns the props of the `SignIn` block for the methods you name: emailed code, password (by email or username, with the reset email and the two-factor step), sign-in link, passkey and single sign-on. `signUpHandlers(client, options)` returns the props of the `SignupForm` block: create the account, confirm its address by link or by code, and single sign-on. `resetPasswordHandlers(client, token)` returns the props of the `ResetPassword` block, the page the reset email opens. `loadAccountSecurity` and `accountSecurityHandlers` load and change what the `AccountSecurity` block shows: password, two-factor, passkeys, sessions and connected accounts. `loadOrganizationMembers` and `organizationMembersHandlers` do the same for the `OrganizationMembers` block: members, roles and invitations.
