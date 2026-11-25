---
"@entro314labs/entro-auth": patch
---

Discard an authenticator app setup that was never finished when two-factor is turned on with a sent code. Its backup codes, which the account's owner may never have kept, no longer pass the second step. Whether two-factor is off is read from the database, and any row left while it is off is discarded, including rows from before they recorded whether the setup was finished.
