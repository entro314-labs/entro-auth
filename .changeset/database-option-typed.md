---
"@entro314labs/entro-auth-core": patch
"@entro314labs/entro-auth-kysely-adapter": patch
---

The `database` option is typed in an application that does not have Bun's types. Its type imported `Database` from `bun:sqlite` and `DatabaseSync` from `node:sqlite`; where either did not resolve, which is any application without `@types/bun`, the whole option became an error type: `database: 42` compiled, and a type-aware linter reported every use of the option as unsafe. The two are now described by the members Entro Auth reads (`BunSqliteDatabase`, `NodeSqliteDatabase`, exported beside `D1Database`), and a Bun or `node:sqlite` database is passed as before. An application that passed a value outside the documented ones may see a type error where it saw none; nothing changes at run time.
