---
"@entro-auth/core": minor
"@entro-auth/cloudflare": minor
---

`perRequest` checks the schema once per isolate instead of on every request, so on Cloudflare Workers a request that needs no query opens no connection after the first. This holds for the Drizzle, CapyDB and Kysely adapters. A mismatch is checked again on the next request, so a migration is enough to recover.

The pass counts for every connection `open` returns. If yours picks between databases, use one `perRequest` for each, or the others are not checked.
