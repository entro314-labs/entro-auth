---
"@entro-auth/memory-adapter": minor
---

BREAKING: A guarded write in a transaction (`incrementOne`) no longer overwrites a row that another write has changed so that its guard does not hold any more. It finds no row if the other write came first. If the other write comes after it and before the transaction ends, the transaction fails with an error and changes nothing. Such a transaction went through, and the other write was lost. This goes for every transaction, not only for passwords. Other writes to the same row are as before: the last one wins.

**What to do:** run a transaction again when it fails in this way, as with a database that reports a serialization failure.
