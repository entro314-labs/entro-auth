---
"entro-auth": patch
---

A sign-in through a provider with `overrideUserInfo` on no longer writes `emailVerified` when it has not changed, so hooks and account events no longer see the address verified again at every sign-in; and an administrator's unban of a user who is not banned now leaves the user untouched.
