---
"entro-auth": patch
---

Signing in with a backup code no longer spends the code when the sign-in challenge has run out or been revoked. The code was removed and the failed-attempt count cleared before the challenge was checked, so a sign-in that ended in `INVALID_TWO_FACTOR_COOKIE`, for instance after a password reset ended the challenge, still cost the person a backup code.

Two different backup codes used for the same account at the same moment now both succeed, where one was refused with `409`. When storing the remaining codes fails on the server, nothing is spent and the same sign-in can be tried again.
