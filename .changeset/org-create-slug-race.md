---
"entro-auth": patch
---

`/organization/create` now answers 400 `ORGANIZATION_ALREADY_EXISTS` when a concurrent request takes the same slug between the slug check and the insert. It used to answer 500 with the database's unique constraint error.
