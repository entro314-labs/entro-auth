---
"@entro-auth/drizzle-adapter": patch
---

`migrate` and `runMigrations()` through the Drizzle adapter leave row-level security and policies on the auth tables as they are. The schema never declares them, so drizzle-kit planned to turn row-level security off, and the whole migration was refused for any database that enables it.
