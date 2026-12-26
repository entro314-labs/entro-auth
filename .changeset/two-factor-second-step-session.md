---
"entro-auth": patch
---

The second step of a two-factor sign-in no longer acts on a session that comes with the request, by cookie or as a bearer token. With another session of the same person, a right code renewed that session, whose token stopped working, and the sign-in was not completed. With somebody else's, the code was checked against their account: it was refused, counted toward their lockout, and a code to be sent went to them. The sign-in's own challenge now decides, and the other session is left as it is.

Checking a code while signed in works as before. If a browser gets a session in another way while a sign-in waits for its second step, that sign-in is given up. A code sent with a challenge that has run out is refused with `INVALID_TWO_FACTOR_COOKIE`, also when a session comes with it.
