---
"@entro314labs/entro-auth-cli": minor
"@entro314labs/entro-auth": minor
---

`generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.
