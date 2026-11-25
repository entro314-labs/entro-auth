---
"@entro314labs/entro-auth": minor
---

With `allowPasswordless`, managing two-factor without a password now needs a fresh session. An account with no password could turn two-factor on or off, read the authenticator's key (`/two-factor/get-totp-uri`) and replace its backup codes from any live session, however long ago it signed in. Where no password is asked for, a session older than `session.freshAge` is now refused with `SESSION_NOT_FRESH` (403). An account with two-factor on gets a fresh session by checking a code (`verifyTotp`, `verifyOtp`, `verifyBackupCode`); others sign in again. Accounts that have a password are unchanged.
