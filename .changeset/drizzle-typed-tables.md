---
"@entro-auth/drizzle-adapter": minor
---

The tables `buildDrizzleSchema` returns are now typed like those of a generated schema file, with the columns of the core, your plugins and your `additionalFields`. Your own tables can reference them, join them and query across them without a generated file. Before, each was a plain Drizzle `Table`. The types come from the type of the options, so write them with `satisfies EntroAuthOptions`; options typed as `EntroAuthOptions` give plain `Table`s, as before.
