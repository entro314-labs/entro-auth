---
"entro-auth": patch
---

The JWT plugin keeps signing with its newest key, and `/jwks` keeps publishing it, however many keys the table holds. Keys were read with a plain `findMany`, which returns 100 rows in no particular order: a deployment that rotates its key could, past 100 keys, stop finding the live one, and then signed with an older key or made a new one on each request. Keys are now read newest first, the newest 1000 of them.
