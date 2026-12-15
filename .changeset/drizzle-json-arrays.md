---
"@entro-auth/drizzle-adapter": patch
---

The Drizzle adapter takes `arrays: "json"` to store `string[]` and `number[]` fields as `jsonb` on Postgres, as the built-in migrations of a direct database connection made them. Without it, an application moved from a direct connection to `buildDrizzleAdapter` wrote those fields as JSON strings, which broke the OAuth provider's client registration. The default stays native arrays, as `generate` writes them.
