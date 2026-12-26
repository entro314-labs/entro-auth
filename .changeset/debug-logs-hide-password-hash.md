---
"@entro-auth/core": patch
---

The debug logs of a database adapter leave a password's hash out of the conditions they show, and out of everything they show of `incrementOne`. What the debug logs show of other writes and reads still holds hashes and tokens as they are stored.
