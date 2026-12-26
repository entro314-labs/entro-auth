---
"@entro-auth/memory-adapter": patch
---

A conditional write in a transaction (`incrementOne`, `updateMany`) no longer overwrites a row that another write has changed so that the condition does not hold any more. The transaction is run again instead, up to five times, and sees the other write. Other writes to the same row are as before: the last one wins.
