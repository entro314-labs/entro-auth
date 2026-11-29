---
"@entro314labs/entro-auth": patch
---

`listAccounts` returns the provider account in database-free mode on every server instance. Without a database the account lives in a signed cookie, and only the instance that handled the sign-in listed it; any other one, which on serverless is every later request, answered an empty list. The account comes back without its tokens, as a stored one does.
