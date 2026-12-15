---
"entro-auth": patch
"@entro-auth/core": patch
---

Email OTP and magic link sign-in for unverified users, SIWE nonces, and the SAML and DPoP replay checks no longer fail on MySQL or SQL Server tables whose `id` column is `varchar(36)`, as the CLI generates them. A single-use marker whose full id the column rejects as too long is stored under its first 36 characters instead.
