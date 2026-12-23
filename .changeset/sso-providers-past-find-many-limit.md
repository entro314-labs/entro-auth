---
"@entro-auth/sso": patch
---

`GET /sso/providers` now lists every provider the signed-in person may see, including those of organizations they administer. It read the first `advanced.database.defaultFindManyLimit` providers of the whole table (100 by default) and picked the caller's from those, so on an instance with more providers than that, a person's own could be missing from their list.
