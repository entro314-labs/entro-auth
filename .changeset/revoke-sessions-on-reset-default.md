---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-oauth-provider": minor
---

A password reset revokes all of the user's sessions by default: `emailAndPassword.revokeSessionsOnPasswordReset` now defaults to `true`.

With the OAuth provider plugin, the reset also revokes the user's OAuth tokens unless `revokeGrantsOnPasswordReset` is `false`. Set `revokeSessionsOnPasswordReset: false` to keep other sessions.
