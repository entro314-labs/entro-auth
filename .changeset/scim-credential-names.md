---
"@entro-auth/scim": minor
"@entro-auth/iris": minor
---

BREAKING: the `scimManagedCredential` table has a new optional `name` column. Run `npx @entro-auth/cli@latest migrate`, or `generate` and apply the schema with your ORM, before you deploy this version: an adapter that checks the tables against the schema refuses every request until the column exists.

A managed SCIM credential can have a name. `createSCIMManagedConnection` and `rotateSCIMManagedCredential` take an optional `name` of up to 100 characters without control characters, and a credential answers with it as `name`, `null` when it was given none. It is a label for whoever manages the connection and no part of the token. The Iris UI `ScimTokens` handlers pass the block's name field on and show it in the list (`names: true`).
