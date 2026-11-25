---
"@entro314labs/entro-auth-cli": patch
---

`generate` says so when it cannot reach the database. For the built-in Kysely adapter the command compares your schema with the live database; when the connection failed it printed the driver's bare error (an empty message for a refused connection) and a stack. It now names the failure, explains why the database has to be reachable, writes no file and exits with 1.
