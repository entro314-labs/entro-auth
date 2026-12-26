---
"@entro-auth/memory-adapter": patch
---

A conditional write in a transaction (`incrementOne`, `updateMany`) no longer overwrites a row that another write has changed so that the condition does not hold any more. This goes for every transaction, not only for passwords. Its callback is run again instead, up to five times in all, and sees the other write. If it never gets through, the transaction fails with an error and changes nothing. Other writes to the same row are as before: the last one wins.
