---
"@entro-auth/drizzle-adapter": minor
---

`string[]` and `number[]` fields that Drizzle keeps in a JSON column now have their type. On MySQL, SQLite, and Postgres with `arrays: "json"`, such a column was `unknown`; `generate` now writes `.$type<string[]>()` or `.$type<number[]>()` on it, and the tables from `buildDrizzleSchema` have the same types. The columns in the database do not change, so regenerating the schema gives no migration.
