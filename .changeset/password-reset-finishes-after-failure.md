---
"entro-auth": patch
---

A password reset that was saved is announced even if something after it fails, such as the store that keeps the sessions. Every plugin's `onPasswordReset`, your own `emailAndPassword.onPasswordReset` and, for a reset by email code, marking the address as verified now run whatever fails before them. The request still answers with the error.

`/change-password` with `revokeOtherSessions` answers 500 with the code `PASSWORD_CHANGED_BUT_NOT_FINISHED` in that case, together with the cookie of the caller's new session. It used to leave the caller without one.
