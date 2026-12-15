---
"@entro-auth/drizzle-adapter": minor
---

`buildDrizzleAdapter((relations) => drizzle({ client, relations }), { provider })` from `@entro-auth/drizzle-adapter/build-schema` makes the Drizzle adapter with the auth schema built from your options: no schema file, and your own driver and client. Use it in place of a direct database connection through Kysely.
