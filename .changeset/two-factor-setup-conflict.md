---
"entro-auth": patch
---

Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one withdraws it and answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Whether two-factor is on is read from the database, not from a session that may lag behind it, wherever a setup is started, finished or discarded. While it is off a row is an unfinished setup: `enable` starts it over and does not answer `TOTP_ALREADY_ENABLED`, and `verifyTotp` does not mark a setup that was replaced meanwhile.
