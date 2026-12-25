---
"entro-auth": patch
---

`@types/react` is declared as an optional peer dependency. `entro-auth/react` uses React's types, and with a strict package layout (pnpm with `hoist: false` or its global virtual store, Yarn PnP) TypeScript could not find them, although your app had them installed. An app without React gets no warning when it installs the package.
