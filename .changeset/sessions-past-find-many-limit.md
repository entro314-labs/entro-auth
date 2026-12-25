---
"entro-auth": patch
"@entro-auth/core": patch
---

Listing a user's sessions, "sign out everywhere else", revoking a session by its id and the `delete` database hooks of a bulk delete now cover every row. Each read the rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default): an account with more sessions than that kept the rest signed in after `revokeOtherSessions`, `/revoke-session` answered `status: true` for a session past the limit without revoking it, and rows past the limit were deleted without their hooks running. A bulk delete on a model without `delete` hooks no longer reads the rows first.
