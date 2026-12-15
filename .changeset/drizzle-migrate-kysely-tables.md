---
"@entro-auth/drizzle-adapter": patch
"@entro-auth/core": patch
"@entro-auth/cli": patch
---

`migrate` and `runMigrations()` through the Drizzle adapter now work on tables the built-in Kysely migrations made. An existing column's default, its nullability and a type of the same kind (`timestamptz` where the Drizzle schema says `timestamp`) are left as they are and listed, as the built-in migrations do, instead of refusing the whole migration. A change to a type of another kind is still refused. The Drizzle adapter docs now say that tables from a direct database connection need `camelCase: true`.
