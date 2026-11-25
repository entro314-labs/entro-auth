---
"@entro314labs/entro-auth-kysely-adapter": patch
---

The SQLite, Bun SQLite, Node SQLite and D1 introspectors now follow Kysely 0.29's `DatabaseIntrospector`.

- Every table they report carries `isForeign: false`.
- They no longer implement `getMetadata()`, which Kysely 0.29 removed. On Kysely 0.28, call `getTables()` instead.
