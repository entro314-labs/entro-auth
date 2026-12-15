---
"@entro-auth/cli": patch
---

The CLI now installs with the project's own package manager: its `packageManager` field, lock file or workspace config decide before the program that started the CLI. `npx @entro-auth/cli upgrade` in a pnpm project used to install with npm and write a `package-lock.json`.
