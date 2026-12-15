---
"@entro-auth/passkey": patch
"entro-auth": patch
---

A passkey whose removal the database has not confirmed (on a database without transactions, or when the commit's outcome is unknown) can no longer sign in or answer a second step. It used to keep working until a retried removal went through. Retrying the removal still clears it.
