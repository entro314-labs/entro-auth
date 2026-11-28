---
"@entro314labs/entro-auth-cli": patch
---

The CLI loads a config that imports `server-only` or `client-only`, or imports a module of the application that does. It used to stop and ask for the import to be taken out first, which a Next.js application cannot do for the modules its config depends on.
