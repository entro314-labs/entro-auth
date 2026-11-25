---
"@entro314labs/entro-auth-expo": minor
---

`signIn.social` in the Expo client reports a sign-in that was held back for two-factor: its data carries `twoFactorRedirect: true`, as a password sign-in's does, and the client keeps the cookie the second step is checked against. Before, the browser came back, nothing was stored that the app could read, and the person was left signed out with no prompt for a code.
