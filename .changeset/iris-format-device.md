---
"@entro314labs/entro-auth-iris": patch
---

`loadAccountSecurity` takes `formatDevice`, which names a session from its browser and system. A session was always named in English ("Chrome on macOS"), which a translated account page could not change.
