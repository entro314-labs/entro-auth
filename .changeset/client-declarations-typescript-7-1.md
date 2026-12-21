---
"entro-auth": patch
---

Under TypeScript 7.1, an app that exports an auth client created in another workspace package stops with TS2883 (`The inferred type of 'authClient' cannot be named without a reference to 'ReactAuthClient'`) unless the app lists `entro-auth` among its own dependencies. TypeScript 7.1 now refuses what earlier versions wrote out as an import the app could not resolve. The TypeScript page of the docs describes the setup, and nothing changes for apps that already depend on `entro-auth` directly.
