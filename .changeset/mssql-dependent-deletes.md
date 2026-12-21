---
"@entro-auth/kysely-adapter": patch
---

On SQL Server, the Kysely adapter now deletes or clears the rows that reference a row before deleting it, following each table's declared `cascade` or `set null` rule, in one transaction. Deleting a user, an OAuth client, an agent host or a session now leaves the same rows behind as on PostgreSQL, also where the migration had to create the foreign key with `ON DELETE NO ACTION`. A `cascade` key from a table to itself is the exception: deleting a row that still has children fails on SQL Server, as the database keeps that key as `NO ACTION`.
