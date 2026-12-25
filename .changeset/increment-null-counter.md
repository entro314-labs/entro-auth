---
"@entro-auth/kysely-adapter": patch
"@entro-auth/drizzle-adapter": patch
"@entro-auth/test-utils": patch
---

`incrementOne` now counts from 0 when the counter holds no value. On SQL databases `NULL + 1` is `NULL`, so a nullable counter that was never written stayed empty however often it was incremented. For two-factor this meant the account lockout never triggered for a row created before `failedVerificationCount` existed: every wrong code left the count empty. A guard on the counter, such as `count > 0`, still does not match an empty one. The shared adapter suite checks this.
