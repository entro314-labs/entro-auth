---
"@entro-auth/oauth-provider": patch
---

The OAuth client, consent and resource lists now return every matching record, in the order the records were made. They stopped at `advanced.database.defaultFindManyLimit` (100 by default). Introspection of an opaque token now merges the custom claims of every resource the token is bound to, where it read the first page of them.
