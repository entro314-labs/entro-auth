---
"@entro314labs/entro-auth-kysely-adapter": minor
"@entro314labs/entro-auth-core": minor
"@entro314labs/entro-auth": minor
---

`database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).
