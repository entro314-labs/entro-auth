---
"@entro-auth/drizzle-adapter": minor
"@entro-auth/kysely-adapter": minor
---

BREAKING: `updateMany` always returns how many rows it matched, or fails. With drivers that tell no number it returned 0, although the rows were written: Durable Objects, sql.js and SQLite proxies with Drizzle, and Kysely dialects that leave `numAffectedRows` out. The rows are counted by the database now, with `RETURNING`, on SQLite and PostgreSQL, and so are those of Drizzle's `deleteMany`.

MySQL, and SQL Server with Kysely, cannot be asked in this way. If the driver tells no number there, `updateMany`, and `deleteMany` with Drizzle, fail with an error that says the write may have gone through.

**What to do:** nothing with the usual drivers. With a MySQL proxy or a dialect of your own, return `affectedRows` or `rowsAffected` for Drizzle, and `numAffectedRows` for Kysely.
