---
"@entro-auth/drizzle-adapter": minor
"@entro-auth/kysely-adapter": minor
---

BREAKING: `updateMany` and `deleteMany` always return how many rows they matched, or fail. With drivers that tell no number they returned 0, although the rows were written or deleted: Durable Objects, sql.js and SQLite proxies with Drizzle, and Kysely dialects that leave `numAffectedRows` out. The rows are counted by the database now, with `RETURNING`, on SQLite and PostgreSQL.

MySQL, and SQL Server with Kysely, cannot be asked in this way. If the driver tells no number there, both fail with an error that says the write may have gone through. With Kysely on MySQL, so do `update` and `consumeOne`, which answered that no row was found.

**What to do:** nothing with the usual drivers. With a MySQL proxy or a dialect of your own, return `affectedRows` or `rowsAffected` for Drizzle, and `numAffectedRows` for Kysely.
