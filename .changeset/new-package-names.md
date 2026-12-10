---
"@entro-auth/agent": minor
"@entro-auth/agent-auth": minor
"@entro-auth/agent-cli": minor
"@entro-auth/api-key": minor
"@entro-auth/call": minor
"@entro-auth/capydb": minor
"@entro-auth/ciba": minor
"@entro-auth/cimd": minor
"@entro-auth/cli": minor
"@entro-auth/cloudflare": minor
"@entro-auth/core": minor
"@entro-auth/dbsc": minor
"@entro-auth/drizzle-adapter": minor
"@entro-auth/expo": minor
"@entro-auth/fetch": minor
"@entro-auth/i18n": minor
"@entro-auth/iris": minor
"@entro-auth/kysely-adapter": minor
"@entro-auth/mcp": minor
"@entro-auth/memory-adapter": minor
"@entro-auth/oauth-provider": minor
"@entro-auth/opsisid": minor
"@entro-auth/passkey": minor
"@entro-auth/sso": minor
"@entro-auth/tanstack-start": minor
"@entro-auth/test-utils": minor
"entro-auth": minor
---

The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.

- `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
- Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
- Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
- The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.

See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).
