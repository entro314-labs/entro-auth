---
"@entro-auth/drizzle-adapter": patch
"@entro-auth/cli": patch
---

The generated Drizzle schema no longer imports `uniqueIndex` when no table uses it. This happened when a plugin's field was both `unique` and `index`, which is written as a unique column, and it failed linters and TypeScript projects that refuse unused imports.
