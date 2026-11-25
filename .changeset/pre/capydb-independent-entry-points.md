---
"@entro314labs/entro-auth-capydb": patch
---

Let the CapyDB database adapter and the K/V storage be installed one without the other. `@capydb/drizzle`, `drizzle-orm` and `postgres` are now optional peer dependencies, as `@capydb/kv` and `@upstash/redis` already were, so a project that only uses `@entro314labs/entro-auth-capydb/kv` beside another database is not asked for the database packages.
