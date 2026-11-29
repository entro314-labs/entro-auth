---
"@entro314labs/entro-auth": patch
---

The declaration of an application that imports only `@entro314labs/entro-auth/minimal` no longer names types through the core package. Such an application built with `declaration: true`, but its declaration file read `import("@entro314labs/entro-auth-core").AuthContext` and three more, which a package that does not depend on the core cannot resolve: those types were `any` to whoever imported the declaration. The minimal entry now exports the core's types, so they are named through it.
