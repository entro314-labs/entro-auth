---
"@entro-auth/drizzle-adapter": minor
"@entro-auth/cli": minor
"entro-auth": minor
---

`npx @entro-auth/cli@latest migrate` and `runMigrations()` now work with the Drizzle adapter on PostgreSQL. With `drizzle-kit` installed, they create the auth tables, columns and indexes the database is missing, in one transaction, and keep the built-in migrations' rules: only additions run, a required column without a default is not added to a table with rows, what the auth tables no longer have stays in the database, and other tables are left alone. `runMigrations()` now also works in `entro-auth/minimal` with such an adapter. On MySQL and SQLite, apply the schema with drizzle-kit as before.
