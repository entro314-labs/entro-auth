---
"entro-auth": patch
---

Password reset links issued before the password was reset or changed now answer `INVALID_TOKEN` instead of setting a new password. A link now records a keyed digest of the password it replaces. Upgrade servers that share verification storage together: a server on an older version cannot read links issued by this one.
