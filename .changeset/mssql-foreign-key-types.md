---
"entro-auth": patch
---

On SQL Server, `migrate` now gives a column that references a field other than `id` the same type and length as the column it references. Before, it created such a column as `varchar(36)`, and SQL Server refused the foreign key whenever the referenced column was longer, such as a unique `varchar(255)` string. When the referenced table already exists, the new column copies the column the database holds.
