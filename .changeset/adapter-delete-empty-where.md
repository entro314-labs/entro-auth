---
"@entro-auth/core": patch
"@entro-auth/test-utils": patch
---

`adapter.delete` with an empty `where` now deletes nothing, as `adapter.update` already updated nothing. On the Kysely and Drizzle adapters it deleted every row of the table. Use `deleteMany` to delete in bulk on purpose. The shared adapter suite checks this.
