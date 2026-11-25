---
"@entro314labs/entro-auth": patch
---

`verifyJWT` again accepts a valid token when no base URL is resolved and `jwt.issuer` and `jwt.audience` are unset. It skips the issuer and audience checks and logs a warning, as documented, where jose 6.2.18 had started rejecting such tokens.
