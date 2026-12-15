---
"@entro-auth/drizzle-adapter": patch
---

`drizzleAdapter` now refuses `transaction: true` at start-up on Drizzle's synchronous SQLite drivers (`node:sqlite`, better-sqlite3, `bun:sqlite`, Durable Object SQLite, Expo). Those drivers commit as soon as the transaction callback returns, before the adapter's writes run, so the option never rolled anything back. If you set it on one of them, remove it or set it to `false`; nothing else changes.
