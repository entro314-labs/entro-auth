---
"@entro314labs/entro-auth": minor
---

The two-factor plugin adds `auth.api.verifyTwoFactorCode`, a server-only check of a code from the authenticator app or a backup code, for a sign-in your server runs for a native app or a CLI, which has no session and no two-factor cookie.

Check the user's first factor before you call it. It creates no session and sets no cookie. It follows the second step of a browser sign-in: two-factor has to be on for the account, read from the database; an authenticator app counts once its setup was finished; wrong codes count toward the account's lockout, which the browser sign-in shares, and a right one clears the count; an accepted backup code is spent. An unknown user and one without two-factor are both answered with `TWO_FACTOR_NOT_ENABLED`. The per-sign-in attempt cap of the browser flow belongs to its cookie, so a flow of your own caps its attempts itself.
