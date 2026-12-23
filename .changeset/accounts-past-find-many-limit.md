---
"entro-auth": patch
---

Someone with more linked accounts than `advanced.database.defaultFindManyLimit` (100 by default) now has all of them read. `listUserAccounts`, unlinking, and every check that looks through a person's accounts stopped at the first page.
