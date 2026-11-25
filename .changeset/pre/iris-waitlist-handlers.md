---
"@entro314labs/entro-auth-iris": minor
---

Add `waitlistHandlers(client)`, the props that connect the Iris UI `Waitlist` block to the `waitlist` plugin, and `openInvitation(client, token)`, which opens an invitation on the page its link leads to and answers the invited address for `SignupForm`'s new `email` prop. The guide also shows passing what `secondFactorFromRedirect` answers to the `SignIn` block as `resume`, to finish a sign-in that came back held for the second step.
