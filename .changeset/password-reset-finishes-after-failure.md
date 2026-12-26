---
"entro-auth": patch
---

A password reset that was saved is announced even if the sessions could not be revoked afterwards, for example because the store that keeps them is down. Every plugin's `onPasswordReset`, your own `emailAndPassword.onPasswordReset` and, for a reset by email code, marking the address as verified run in that case too. The request still answers with the error.
