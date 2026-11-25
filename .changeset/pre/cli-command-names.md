---
"@entro314labs/entro-auth-cli": patch
---

The CLI can be run with `pnpm dlx`. Its commands were `@entro314labs/entro-auth` (a package name, not a command name) and `auth`, so `pnpm dlx @entro314labs/entro-auth-cli generate` stopped with `ERR_PNPM_DLX_MULTIPLE_BINS`. They are now `entro-auth`, `entro-auth-cli` and `auth`.
