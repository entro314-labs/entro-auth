---
"@entro314labs/entro-auth": minor
---

Changing an account's email now needs a fresh session unless the current address confirms the change. `/change-email` without `sendChangeEmailConfirmation`, and `/email-otp/request-email-change` without `changeEmail.verifyCurrentEmail`, proved the change from the new address alone, so any live session, however old, could move the account to an address of its holder's choosing and reset the password from there. Those requests are now refused with `SESSION_NOT_FRESH` (403) when the session signed in longer ago than `session.freshAge`. Where the current address confirms, by link or by code, nothing changes.
