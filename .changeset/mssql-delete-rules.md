---
"entro-auth": patch
---

On SQL Server, `migrate` now creates the OAuth provider, CIBA, agent auth and SCIM tables instead of failing with "may cause cycles or multiple cascade paths". SQL Server refuses a foreign key that would let one delete reach a table along two paths, so the migration keeps the declared delete rule on the first path to each table and gives the other keys `ON DELETE NO ACTION`, judged against the keys the database already holds. Existing foreign keys are not changed.
