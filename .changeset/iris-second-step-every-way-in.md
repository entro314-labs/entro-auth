---
"@entro314labs/entro-auth-iris": minor
---

The sign-in handlers offer the second step for every way in. `onSecondFactor` and `onSendSecondFactor` came only with the `password` method, so a sign in by emailed code to an account with two-factor on was answered with a second step the block had no handler for. `secondFactorFromRedirect(address)` reads the mark a provider or sign-in link returns with when the account owes a second step, and answers what a handler would have.
