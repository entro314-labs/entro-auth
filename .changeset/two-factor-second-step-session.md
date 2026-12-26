---
"entro-auth": minor
"@entro-auth/passkey": minor
---

BREAKING: A request that carries the two-factor cookie of a pending sign-in is the second step of that sign-in, whatever session comes with it, by cookie or as a bearer token. The session was used before. With another session of the same person, a right code renewed that session, whose token stopped working, and the sign-in was not completed. With somebody else's, the code was checked against their account: it was refused, counted toward their lockout, and a code to be sent went to them. The other session is now left as it is.

Checking a code while signed in works as before when no sign-in is pending. If a browser gets a session in another way, a sign-in that waited for its second step is given up. A code sent with a challenge that has run out is refused with `INVALID_TWO_FACTOR_COOKIE`, also when a session comes with it, and the refusal clears the cookie.

**What to do:** if your server code calls `auth.api.verifyTOTP`, `verifyTwoFactorOTP`, `verifyBackupCode` or `verifyPasskeySecondFactor` to have the signed-in person prove it is them, pass `requireSession: true`. Without it, the call can complete a sign-in to another account and return that account's user. In a client that checks a code while signed in, send the code again when `INVALID_TWO_FACTOR_COOKIE` comes back.
