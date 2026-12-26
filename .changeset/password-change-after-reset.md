---
"entro-auth": patch
---

Changing a password no longer puts it over one that a reset has just set. A `/change-password` request that had checked the old password before the reset was saved still wrote its own, so somebody who knew the old password and was signed in could take the account back from its owner. It is refused with `INVALID_PASSWORD` now.
