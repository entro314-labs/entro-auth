---
"entro-auth": patch
---

Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Whether two-factor is on is read from the database, not from a session that may lag behind it, wherever a setup is started, finished or discarded. While it is off a row is an unfinished setup: `enable` starts it over and does not answer `TOTP_ALREADY_ENABLED`, and `verifyTotp` does not mark a setup that was replaced meanwhile. A call that answers 409 leaves nothing of its own stored: when new backup codes are asked for while a setup is being written, the setup stands and answers without `backupCodes`. `generateBackupCodes` reads whether two-factor is on from the database as well. A setup is finished once: a row that was proved and left behind with two-factor off is not turned on again by `verifyTotp`, which answers `TOTP_NOT_ENABLED`; `enable` starts over.
