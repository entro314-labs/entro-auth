---
"@entro314labs/entro-auth-passkey": patch
"@entro314labs/entro-auth-i18n": patch
---

A passkey the database refuses to delete is no longer left marked where the adapter runs transactions. The removal is announced before the delete so that a late delete cannot be missed, and an error could not tell a refused delete from one still on its way, so the passkey stayed marked and no other passkey of the account could be removed. The delete now runs in a transaction of its own: a statement refused inside it is rolled back, the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. Without transactions, and when the commit itself fails, the answer is `PASSKEY_REMOVAL_PENDING` as before.
