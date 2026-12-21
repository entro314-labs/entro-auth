---
"entro-auth": patch
---

On Microsoft SQL Server, tables created by `migrate` now allow several rows without a value in an optional unique column. SQL Server's unique constraint counts NULLs as equal, so the inline `UNIQUE` that `migrate` used to put on such a column allowed only one row without a value, and the next insert without one failed. A new table now gets a unique index on that column that skips rows without a value (`<table>_<column>_uidx ... WHERE <column> IS NOT NULL`), the same index `migrate` already created for columns added to existing tables. Required unique columns, and other databases, are unchanged.

`migrate` does not change tables created by an earlier version: their inline constraint stays. To allow several rows without a value in such a column, look up the system-generated name of the constraint on that column, then replace the constraint with a filtered unique index:

```sql
SELECT key_constraints.name
FROM sys.key_constraints AS key_constraints
INNER JOIN sys.index_columns AS index_columns
	ON index_columns.object_id = key_constraints.parent_object_id
	AND index_columns.index_id = key_constraints.unique_index_id
INNER JOIN sys.columns AS columns
	ON columns.object_id = index_columns.object_id
	AND columns.column_id = index_columns.column_id
WHERE key_constraints.type = 'UQ'
	AND key_constraints.parent_object_id = OBJECT_ID('<table>')
	AND columns.name = '<column>';

ALTER TABLE <table> DROP CONSTRAINT <constraint_name>;
CREATE UNIQUE INDEX <table>_<column>_uidx ON <table> (<column>) WHERE <column> IS NOT NULL;
```

SQL Server requires `QUOTED_IDENTIFIER` on to create a filtered index and to insert, update or delete rows in a table that has one. Most drivers turn it on; the ODBC `sqlcmd` leaves it off unless you pass `-I`.
