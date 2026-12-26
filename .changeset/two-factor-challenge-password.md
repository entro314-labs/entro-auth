---
"entro-auth": patch
---

A new password ends the sign-ins that wait for their second step. Somebody who knew the old password and had got that far could still complete the sign-in, for as long as the challenge lasted, after a password reset, a password change or an administrator setting a new password. Turning two-factor off ends them as well.

A challenge that has ended is cleared from the browser with the refusal. It is also cleared by a sign-in that your server makes without the request's headers, so the next person in the same browser is not asked for the earlier one's code.
