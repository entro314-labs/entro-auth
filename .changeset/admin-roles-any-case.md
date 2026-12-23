---
"entro-auth": patch
---

The admin plugin now treats `adminRoles` written in another letter case, or as a comma-separated string with spaces, as the roles they name. Start-up accepted `adminRoles: ["Admin"]` for a role called `admin`, but the rule that an admin cannot be impersonated compared the names exactly, so it never applied and one admin could impersonate another. A string such as `"admin, superAdmin"` was refused at start-up because of the space. Each entry is now resolved once to the configured role name.
