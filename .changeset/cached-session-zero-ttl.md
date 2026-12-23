---
"entro-auth": patch
---

With secondary storage, updating a user in the last second of one of their sessions no longer stores that session without an expiry. The remaining time rounded down to zero, which storage reads as "keep for good"; the entry is now removed.
