---
"@entro314labs/entro-auth": patch
---

The `verify-totp` call that finishes a two-factor setup now answers what is true afterwards. It answered the user with `twoFactorEnabled: false` and the token of the session it had just replaced, so a client that read the answer showed two-factor as off and held a token that no longer worked. The answer now carries the updated user and the new session's token.
