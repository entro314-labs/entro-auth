---
"entro-auth": patch
---

A social sign-in with `requireEmailVerification` now gets a session on the sign-in where the provider first reports an existing user's email as verified. That sign-in used to fail with `email_not_verified`, even though it marked the email verified, and only the next sign-in worked.
