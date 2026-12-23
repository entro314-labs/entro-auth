---
"@entro-auth/core": minor
"@entro-auth/drizzle-adapter": minor
---

The relations `buildDrizzleSchema` returns are now typed, so `db.query.user.findMany({ with: { sessions: true } })` knows its result, plugin tables included. They have the types of the generated file's `authRelations`. As with the tables, they come from the type of the options: options typed as `EntroAuthOptions` give any relations, as before. When a table has two foreign keys to the same table, the second one's relation is not in the types. A misspelled relation or table name in a query on these relations, which compiled before, is now a type error.
