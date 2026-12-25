---
"entro-auth": minor
"@entro-auth/core": minor
---

BREAKING: Without a database, an account cookie (`account.storeAccountCookie`) that names another user than the session is refused. `getAccessToken`, `refreshToken` and `accountInfo` answer `ACCOUNT_NOT_FOUND`, `listAccounts` and the provider's sign-out URL leave it out, and the cookie is cleared with a warning in the log that names the provider. It was accepted, because server instances without a database each give the same person an id of their own. A sign-in sets the session and the account together, so the two differ only when they come from different sign-ins, and the tokens could be another person's.

**What to do:** have the person sign in with the provider again when `ACCOUNT_NOT_FOUND` comes back. To keep provider accounts apart from the browser's cookies, use a database.
