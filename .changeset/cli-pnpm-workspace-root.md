---
"@entro-auth/cli": patch
---

`upgrade` and `init` now install into a project that is itself the root of a pnpm workspace. They ran a plain `pnpm add` there, which pnpm refuses (`ERR_PNPM_ADDING_TO_ROOT`), so `upgrade` put `package.json` back and stopped.
