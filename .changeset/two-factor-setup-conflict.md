---
"entro-auth": patch
---

Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one withdraws it and answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Verifying a sent code reads whether two-factor is on from the database, not from a session that may lag behind it.
