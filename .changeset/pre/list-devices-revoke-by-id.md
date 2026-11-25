---
"@entro314labs/entro-auth": minor
---

An account screen can now list where the account is signed in, and sign one of those places out, without handling session tokens. `GET /list-devices` (`authClient.listDevices()`) returns the account's active sessions by id, with `current`, `userAgent`, `ipAddress` and their dates, and no token, so it takes any live session where `/list-sessions` needs a fresh one. `/revoke-session` now takes `{ id }` as well as `{ token }`; an id is looked up among the caller's own sessions, so another account's id does nothing.
