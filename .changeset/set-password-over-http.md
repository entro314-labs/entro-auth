---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
---

`emailAndPassword.allowSetPassword` serves `POST /set-password`: a first password for an account that has none, from a fresh session. `setPassword` stays server-only, so an account screen had to go through a route of the application's own. The new route is off by default, refuses a session older than `session.freshAge` and an account that already has a password, and is held to the password length limits, the Have I Been Pwned check and the rate limit of the other password routes.
