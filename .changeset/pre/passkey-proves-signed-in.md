---
"@entro314labs/entro-auth-passkey": minor
---

A passkey used from a signed-in session of an account with two-factor on (`authClient.passkey.verifySecondFactor()`, with nothing left to set up) now renews the session, as a right code from an authenticator app does: a new token, the same session, fresh again. It answered success and left the session as it was, so an account whose second step is a passkey had no way to make a session fresh short of signing in again.

A client that stores the session token itself must take the new one from the response.
