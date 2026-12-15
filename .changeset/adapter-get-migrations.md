---
"@entro-auth/core": minor
---

Adapters can plan their own migrations with an optional `getMigrations` member, returning the statements to run, the reasons they may not run (`unsafeChanges`), and `runMigrations`. `runMigrations()` and the CLI's `migrate` use it when an adapter has it.
