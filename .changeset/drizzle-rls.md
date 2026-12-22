---
"@entro-auth/drizzle-adapter": minor
---

The Drizzle adapter works with row-level security on the auth tables of any Postgres database. `rls` names the settings your policies read, such as `{ "app.role": "auth" }` or `{ "request.jwt.claims": { role: "service_role" } }`, or a database `role` to switch to. Every query then runs in a transaction that carries them, and they end with it, so a pooled connection does not pass them on.
