---
"@entro-auth/drizzle-adapter": minor
---

`buildDrizzleSchema(options, { provider })` from `@entro-auth/drizzle-adapter/build-schema` builds the auth tables and their Relations v2 part as Drizzle objects at run time, so an application can use the Drizzle adapter without a generated schema file. It builds the same schema `npx @entro-auth/cli@latest generate` writes, including plugin tables, renamed models and fields, number or UUID ids, plural table names, camelCase names and a Postgres `schemaName`.
