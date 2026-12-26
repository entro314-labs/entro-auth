---
"entro-auth": minor
---

BREAKING: The `onPasswordReset` callbacks also run after a password reset that was saved when its second revocation of the sessions failed, for example because the store that keeps them is down. That goes for every plugin's, for your own `emailAndPassword.onPasswordReset` and, for a reset by email code, for marking the address as verified. They were skipped, although the password was changed. The request still answers 500, whatever the callbacks do.

Sessions in secondary storage are removed there after the save by the first revocation too. If only that fails, the callbacks are skipped as before.

**What to do:** if your callback assumes that every session of the user is gone, check that before you rely on it.
