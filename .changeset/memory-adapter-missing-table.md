---
"@entro314labs/entro-auth-memory-adapter": patch
---

The memory adapter starts a table that was not listed as an empty one. `memoryAdapter({})` now works: a read, count, join or delete on a table the store did not name answered `Model user not found`, so an application's tests had to build the store from the schema first. A model the schema does not have is still refused.
