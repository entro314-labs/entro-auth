---
"@entro314labs/entro-auth-cli": patch
---

`init` no longer overwrites an auth config the project already has. When it finds one in a usual location (such as `lib/auth.ts` or `src/lib/auth.ts`), it leaves the file as it is, says so, and skips the database, email and password, and social provider steps that only fed a new config. Before, it replaced the file with a newly generated one, so the existing providers, plugins and database settings were lost.
