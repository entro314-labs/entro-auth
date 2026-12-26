# auth

## 2.5.0

### Minor Changes

- aeb1a83: A new command, `saml-idp check-config`, checks the `samlIdp()` options in your auth config without starting a server.
  
  It lists every option the plugin refuses, or its warnings, what the identity provider and each service provider are set to do, and the dates and keys of their certificates. It exits with 1 when an option is refused or a certificate has expired, so it can run in CI before a deployment. It prints no private key and no secret, and does not query the database itself.
- 5c5aa6c: New commands for a SAML identity provider built with `@entro-auth/saml-idp`, under `npx @entro-auth/cli@latest saml-idp`:
  
  - `decode` explains a captured SAMLRequest or SAMLResponse, from a URL, a form body, base64 or XML, and checks its signatures, dates and addressees as its receiver would. It decrypts an encrypted assertion when given the service provider's key.
  - `inspect` reads an identity provider's metadata as a service provider does, and checks its schema, its URLs, its signature and the dates and keys of its certificates.
  - `keygen` makes an RSA signing key and a self-signed certificate. The key goes to a file only its owner can read, or to standard output when asked with `--print-key`.
  - `sp-from-metadata` prints an entry of the plugin's `serviceProviders` from a service provider's metadata, given as an https URL or a file.
  - `smoke` sends a running identity provider about 20 requests, most of which it must refuse, and checks that it does. Nobody is signed in by it.
  
  Commands that contact a server refuse private and local addresses unless given `--allow-private`, and never follow a redirect. All but `sp-from-metadata`, whose output is JSON already, take `--json`. Each exits with 1 when a check failed and 2 when it could not run.
- 1f07e18: The `saml-idp` commands use the `@entro-auth/saml-idp` package of your project, so installing the CLI does not install it.
  
  It is an optional peer dependency. `npx @entro-auth/cli@latest saml-idp` finds the package in the project it runs in. Outside a project, fetch both: `npx -p @entro-auth/cli@latest -p @entro-auth/saml-idp@latest entro-auth saml-idp`. When the package is missing, or is not the version the CLI needs, a command says what to install and exits with 2.
- aeb1a83: A new command, `saml-idp request`, makes a sign-in request of a service provider, to try a SAML identity provider by hand.
  
  It prints a URL to open in a browser or, with `--binding post`, an HTML page whose button sends the request. The command itself only fetches the identity provider's metadata. `--sign-key` signs the request with the service provider's private key. Other options set the ACS URL, the RelayState, the NameID format, the authentication context, `ForceAuthn` and `IsPassive`.

### Patch Changes

- 642de57: The generated Drizzle schema no longer imports `uniqueIndex` when no table uses it. This happened when a plugin's field was both `unique` and `index`, which is written as a unique column, and it failed linters and TypeScript projects that refuse unused imports.
- Updated dependencies [bfb2d3d]
- Updated dependencies [d403e03]
- Updated dependencies [6f8204d]
- Updated dependencies [3ef4bbc]
- Updated dependencies [0fb87a8]
- Updated dependencies [a2e8bfc]
- Updated dependencies [c109be5]
- Updated dependencies [04f8874]
- Updated dependencies [895f126]
- Updated dependencies [642de57]
- Updated dependencies [ebf826a]
- Updated dependencies [6ead3b0]
- Updated dependencies [04f8874]
- Updated dependencies [a74d00d]
- Updated dependencies [b7470a3]
- Updated dependencies [8b04705]
- Updated dependencies [6ab71ca]
- Updated dependencies [b536bb8]
- Updated dependencies [e0cad51]
- Updated dependencies [04f8874]
- Updated dependencies [efdfdd1]
- Updated dependencies [33e1bd5]
- Updated dependencies [24ea789]
- Updated dependencies [6984e0d]
- Updated dependencies [126d743]
- Updated dependencies [eaa4946]
- Updated dependencies [564f35c]
- Updated dependencies [564f35c]
- Updated dependencies [6c009d8]
- Updated dependencies [9362e6d]
  - entro-auth@2.5.0
  - @entro-auth/core@2.5.0
  - @entro-auth/drizzle-adapter@2.5.0

## 2.4.0

### Patch Changes

- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [0a88b96]
- Updated dependencies [04303cc]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [6ae9524]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
- Updated dependencies [4bf4d98]
  - entro-auth@2.4.0
  - @entro-auth/core@2.4.0
  - @entro-auth/drizzle-adapter@2.4.0

## 2.3.0

### Minor Changes

- a4bf143: The schema check on the Drizzle and CapyDB adapters now reads the database too, so a migration that was not applied is named before the first request instead of failing in the middle of a sign-in. It used to look at your Drizzle schema object only.
  
  **Before you upgrade:** if a table Entro Auth uses lacks a column your Drizzle schema has, or has a required column without a default that the schema does not have, every request now fails until the database is changed. Run `npx @entro-auth/cli@latest check schema` against the database first. That command now needs a connection for Drizzle.
  
  The check is one catalog query on the first use of each instance.

### Patch Changes

- Updated dependencies [bc919fd]
- Updated dependencies [6e4abb0]
- Updated dependencies [3ebc64f]
- Updated dependencies [1fe3eb7]
- Updated dependencies [7388c3a]
- Updated dependencies [a4bf143]
- Updated dependencies [36e1659]
- Updated dependencies [fc68beb]
- Updated dependencies [cdcb71d]
- Updated dependencies [476bc14]
- Updated dependencies [d5ebc83]
- Updated dependencies [7205eed]
- Updated dependencies [81e3421]
- Updated dependencies [739a77b]
- Updated dependencies [e24ebaf]
- Updated dependencies [d8c8a3a]
- Updated dependencies [a92fbe3]
- Updated dependencies [b0ef075]
- Updated dependencies [a469ad2]
- Updated dependencies [8a8e508]
- Updated dependencies [2cc4e92]
- Updated dependencies [2cfc9f1]
- Updated dependencies [2cfc9f1]
- Updated dependencies [883945c]
  - entro-auth@2.3.0
  - @entro-auth/core@2.3.0
  - @entro-auth/drizzle-adapter@2.3.0

## 2.2.0

### Patch Changes

- 00a7326: `mcp` sets up the documentation MCP server at `https://mcp.entroauth.com/mcp` and `login` signs in against `https://demo.entroauth.com` by default. The former hosts, `mcp.auth.entro314.com` and `demo.auth.entro314.com`, keep working, so an MCP client set up by an earlier version and a stored login need no change.
- Updated dependencies [5f94ece]
- Updated dependencies [00a7326]
  - entro-auth@2.2.0
  - @entro-auth/core@2.2.0
  - @entro-auth/drizzle-adapter@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/core@2.1.0
  - @entro-auth/drizzle-adapter@2.1.0
  - entro-auth@2.1.0

## 2.0.0

### Patch Changes

- ccddbc8: `init` now writes environment variables only to `.env.local` when it exists, or to `.env` otherwise, so template and environment-specific files such as `.env.sample` or `.env.production` no longer receive a generated `ENTRO_AUTH_SECRET`. Variables already defined in `.env` or `.env.local`, including ones declared with `export`, are not added again, an env file that cannot be read stops `init` instead of being skipped, and the next steps name the file the social provider credentials go to.
- Updated dependencies [bdeaed4]
- Updated dependencies [1e17dce]
- Updated dependencies [4cbb4f9]
- Updated dependencies [582ed60]
- Updated dependencies [b758948]
- Updated dependencies [453495d]
- Updated dependencies [2ebbd8c]
- Updated dependencies [4eff481]
- Updated dependencies [060ad56]
- Updated dependencies [fdc7a80]
- Updated dependencies [229b868]
- Updated dependencies [1762cc3]
- Updated dependencies [2976640]
- Updated dependencies [e24c357]
- Updated dependencies [d7b0a34]
- Updated dependencies [3ae34a2]
- Updated dependencies [a45b968]
- Updated dependencies [2d6fa00]
- Updated dependencies [71576d0]
- Updated dependencies [9ab5fe6]
- Updated dependencies [45758f2]
- Updated dependencies [e97398a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [a118d10]
- Updated dependencies [e831c36]
- Updated dependencies [ce78fc7]
- Updated dependencies [59445af]
- Updated dependencies [2086ab7]
- Updated dependencies [2d95d50]
- Updated dependencies [a7cf91d]
- Updated dependencies [026934a]
- Updated dependencies [1121070]
- Updated dependencies [b4b6b8c]
- Updated dependencies [1b45c56]
- Updated dependencies [806354c]
- Updated dependencies [cf67965]
- Updated dependencies [dd576a9]
- Updated dependencies [b758948]
- Updated dependencies [6653cc7]
- Updated dependencies [6653cc7]
- Updated dependencies [f1dc9c2]
- Updated dependencies [5259950]
- Updated dependencies [2ebbd8c]
- Updated dependencies [a7b78a1]
- Updated dependencies [8f9f705]
- Updated dependencies [ac4ba35]
- Updated dependencies [45b49f8]
- Updated dependencies [9cb20c1]
- Updated dependencies [040f00a]
- Updated dependencies [2f6503b]
- Updated dependencies [ef255c6]
- Updated dependencies [3a38c32]
- Updated dependencies [ceae3de]
  - entro-auth@2.0.0
  - @entro-auth/core@2.0.0
  - @entro-auth/drizzle-adapter@2.0.0

## 1.10.5

### Patch Changes

- 06380e0: `upgrade` and `init` now install into a project that is itself the root of a pnpm workspace. They ran a plain `pnpm add` there, which pnpm refuses (`ERR_PNPM_ADDING_TO_ROOT`), so `upgrade` put `package.json` back and stopped.
- @entro-auth/core@1.10.5
  - @entro-auth/drizzle-adapter@1.10.5
  - entro-auth@1.10.5

## 1.10.4

### Patch Changes

- Updated dependencies [643b95c]
  - entro-auth@1.10.4
  - @entro-auth/core@1.10.4
  - @entro-auth/drizzle-adapter@1.10.4

## 1.10.3

### Patch Changes

- Updated dependencies [99e248e]
- Updated dependencies [6228dd9]
  - @entro-auth/drizzle-adapter@1.10.3
  - entro-auth@1.10.3
  - @entro-auth/core@1.10.3

## 1.10.2

### Patch Changes

- Updated dependencies [8e99a52]
  - entro-auth@1.10.2
  - @entro-auth/core@1.10.2
  - @entro-auth/drizzle-adapter@1.10.2

## 1.10.1

### Patch Changes

- d6c3124: The CLI now installs with the project's own package manager: its `packageManager` field, lock file or workspace config decide before the program that started the CLI. `npx @entro-auth/cli upgrade` in a pnpm project used to install with npm and write a `package-lock.json`.
- da53a7e: `migrate` and `runMigrations()` through the Drizzle adapter now work on tables the built-in Kysely migrations made. An existing column's default, its nullability and a type of the same kind (`timestamptz` where the Drizzle schema says `timestamp`) are left as they are and listed, as the built-in migrations do, instead of refusing the whole migration. A change to a type of another kind is still refused. The Drizzle adapter docs now say that tables from a direct database connection need `camelCase: true`.
- Updated dependencies [c76f0cd]
- Updated dependencies [c76f0cd]
- Updated dependencies [da53a7e]
  - @entro-auth/drizzle-adapter@1.10.1
  - @entro-auth/core@1.10.1
  - entro-auth@1.10.1

## 1.10.0

### Minor Changes

- 0fd5388: `npx @entro-auth/cli@latest migrate` and `runMigrations()` now work with the Drizzle adapter on PostgreSQL. With `drizzle-kit` installed, they create the auth tables, columns and indexes the database is missing, in one transaction, and keep the built-in migrations' rules: only additions run, a required column without a default is not added to a table with rows, what the auth tables no longer have stays in the database, and other tables are left alone. `runMigrations()` now also works in `entro-auth/minimal` with such an adapter. On MySQL and SQLite, apply the schema with drizzle-kit as before.

### Patch Changes

- Updated dependencies [0fd5388]
- Updated dependencies [5577632]
- Updated dependencies [375a739]
- Updated dependencies [0fd5388]
  - @entro-auth/core@1.10.0
  - @entro-auth/drizzle-adapter@1.10.0
  - entro-auth@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- Updated dependencies [691ec24]
- Updated dependencies [53d8120]
  - @entro-auth/core@1.9.0
  - @entro-auth/drizzle-adapter@1.9.0
  - entro-auth@1.9.0

## 1.8.0

### Minor Changes

- ea3f984: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- 59153f9: The CLI can be run with `pnpm dlx`. Its commands were `@entro314labs/entro-auth` (a package name, not a command name) and `auth`, so `pnpm dlx @entro314labs/entro-auth-cli generate` stopped with `ERR_PNPM_DLX_MULTIPLE_BINS`. They are now `entro-auth`, `entro-auth-cli` and `auth`.
- 27a54bd: `generate` says so when it cannot reach the database. For the built-in Kysely adapter the command compares your schema with the live database; when the connection failed it printed the driver's bare error (an empty message for a refused connection) and a stack. It now names the failure, explains why the database has to be reachable, writes no file and exits with 1.
- 6a4d3bd: `auth info` now redacts secrets written in snake_case, kebab-case or uppercase (such as `api_key`), plural names like `authTokens`, private key passphrases, and values nested under a secret such as a private key JWK.
- 7374b41: `init` now recognizes TanStack Start and SolidStart projects by their current package names (`@tanstack/react-start`, `@tanstack/solid-start` and `@solidjs/start`) and writes their route handler. TanStack Start with Solid gets a handler that imports `@tanstack/solid-router` and a Solid auth client. The SolidStart handler is now proposed at `src/routes/api/auth/[...auth].ts`.
- 7374b41: `init` no longer overwrites an auth config the project already has. When it finds one in a usual location (such as `lib/auth.ts` or `src/lib/auth.ts`), it leaves the file as it is, says so, and skips the database, email and password, and social provider steps that only fed a new config. Before, it replaced the file with a newly generated one, so the existing providers, plugins and database settings were lost.
- 7374b41: `init` writes a working handler for the Next.js Pages Router. A handler under `pages/` now mounts `toNodeHandler` with Next's body parser turned off, as the Next.js guide shows. Before, it got the App Router handler, which does not work in a Pages Router API route.
- 7374b41: `init` no longer ends by offering to open an onboarding page on a hosted dashboard unrelated to Entro Auth.
- 2c4874c: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.
- f4b3884: The CLI loads a config that imports `server-only` or `client-only`, or imports a module of the application that does. It used to stop and ask for the import to be taken out first, which a Next.js application cannot do for the modules its config depends on.
- 5ee1a1b: Error messages, the error page and the CLI link to `https://auth.entro314.com`. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.
- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.
- Updated dependencies [b7ad7cc]
- Updated dependencies [de25385]
- Updated dependencies [ef9ab63]
- Updated dependencies [0f8d7ab]
- Updated dependencies [2ccd347]
- Updated dependencies [adeaa88]
- Updated dependencies [58cdcad]
- Updated dependencies [3d49f34]
- Updated dependencies [3d49f34]
- Updated dependencies [e758954]
- Updated dependencies [6eeba93]
- Updated dependencies [f7b6ef1]
- Updated dependencies [cb0ba98]
- Updated dependencies [ecae410]
- Updated dependencies [25b2a26]
- Updated dependencies [2d1c349]
- Updated dependencies [ba241cd]
- Updated dependencies [2ea4915]
- Updated dependencies [2408404]
- Updated dependencies [2ea4915]
- Updated dependencies [e758954]
- Updated dependencies [0a507c4]
- Updated dependencies [f920f75]
- Updated dependencies [815d5e7]
- Updated dependencies [42bf00b]
- Updated dependencies [fc4cead]
- Updated dependencies [32b7928]
- Updated dependencies [77f7fc3]
- Updated dependencies [f165c71]
- Updated dependencies [5fd850f]
- Updated dependencies [f165c71]
- Updated dependencies [26a2c44]
- Updated dependencies [5cbccf3]
- Updated dependencies [c37eea6]
- Updated dependencies [fb7ab26]
- Updated dependencies [19850f2]
- Updated dependencies [9854901]
- Updated dependencies [3e4a13c]
- Updated dependencies [a7e4ca2]
- Updated dependencies [c410921]
- Updated dependencies [4e9bc37]
- Updated dependencies [2f5049b]
- Updated dependencies [2c4874c]
- Updated dependencies [f3e2877]
- Updated dependencies [c03518f]
- Updated dependencies [36fa10e]
- Updated dependencies [71f8530]
- Updated dependencies [d3b8f2a]
- Updated dependencies [f91ae71]
- Updated dependencies [78666e1]
- Updated dependencies [fa54cfd]
- Updated dependencies [179f2bf]
- Updated dependencies [d268e42]
- Updated dependencies [7404879]
- Updated dependencies [0b21ba8]
- Updated dependencies [42c936c]
- Updated dependencies [0ee5d4c]
- Updated dependencies [ec0afde]
- Updated dependencies [ec0afde]
- Updated dependencies [034da07]
- Updated dependencies [08dba6c]
- Updated dependencies [3cbe44f]
- Updated dependencies [7e635bc]
- Updated dependencies [e2bcd77]
- Updated dependencies [e69b81b]
- Updated dependencies [b91d155]
- Updated dependencies [c7a7926]
- Updated dependencies [5b5093e]
- Updated dependencies [de9fb2b]
- Updated dependencies [e28e5b3]
- Updated dependencies [5c98756]
- Updated dependencies [50dfb4a]
- Updated dependencies [1f0fd97]
- Updated dependencies [41ebe9a]
- Updated dependencies [ea3f984]
- Updated dependencies [8309b1d]
- Updated dependencies [78666e1]
- Updated dependencies [fa54cfd]
- Updated dependencies [73f87f6]
- Updated dependencies [7a3a84f]
- Updated dependencies [3e80e84]
- Updated dependencies [e16087e]
- Updated dependencies [b460b45]
- Updated dependencies [9acad1f]
- Updated dependencies [d083bf2]
- Updated dependencies [21caea7]
- Updated dependencies [c37eea6]
- Updated dependencies [fb31a1d]
- Updated dependencies [aa3a30d]
- Updated dependencies [ba26532]
- Updated dependencies [116b55a]
- Updated dependencies [47f8dd8]
- Updated dependencies [6da60b5]
- Updated dependencies [41f2d59]
- Updated dependencies [cf196d7]
- Updated dependencies [2c42f5c]
- Updated dependencies [a282ba7]
- Updated dependencies [0fd3417]
- Updated dependencies [6e8782e]
- Updated dependencies [d46e6ca]
- Updated dependencies [1f46266]
- Updated dependencies [4e13e16]
- Updated dependencies [4d4196f]
- Updated dependencies [1c2aca3]
- Updated dependencies [3ddca15]
- Updated dependencies [8a56663]
- Updated dependencies [b21625b]
- Updated dependencies [1bca7f6]
- Updated dependencies [a9aa12e]
- Updated dependencies [a7d4b48]
- Updated dependencies [07b5a5e]
- Updated dependencies [badd3a0]
- Updated dependencies [9442e53]
- Updated dependencies [6da60b5]
- Updated dependencies [b9b1290]
- Updated dependencies [8449373]
- Updated dependencies [2561853]
- Updated dependencies [c37eea6]
- Updated dependencies [c37eea6]
- Updated dependencies [6a172c4]
- Updated dependencies [5ee1a1b]
- Updated dependencies [d62fa0c]
- Updated dependencies [94c73d4]
- Updated dependencies [8b2944c]
- Updated dependencies [cbf3a97]
- Updated dependencies [de9fb2b]
- Updated dependencies [de9fb2b]
- Updated dependencies [d1c8f6b]
- Updated dependencies [c37eea6]
- Updated dependencies [4dcff54]
- Updated dependencies [ca2b94f]
- Updated dependencies [1904e6f]
- Updated dependencies [efabf96]
- Updated dependencies [9ba968e]
- Updated dependencies [3e24f34]
- Updated dependencies [2326bad]
- Updated dependencies [8ca5e3a]
- Updated dependencies [ba6e6a0]
- Updated dependencies [d866bdd]
- Updated dependencies [4be672d]
- Updated dependencies [42c936c]
- Updated dependencies [42c936c]
- Updated dependencies [de9fb2b]
- Updated dependencies [42c936c]
- Updated dependencies [12eaee1]
- Updated dependencies [1267a9f]
- Updated dependencies [307a0d7]
- Updated dependencies [70df0c7]
- Updated dependencies [63ccba5]
- Updated dependencies [46105f1]
- Updated dependencies [179f2bf]
- Updated dependencies [93dd5d1]
- Updated dependencies [959a9c6]
- Updated dependencies [97b231d]
- Updated dependencies [a7aba17]
- Updated dependencies [a3d96ca]
- Updated dependencies [bb4580d]
- Updated dependencies [fcb5f28]
- Updated dependencies [09e7c89]
- Updated dependencies [46105f1]
- Updated dependencies [d49d606]
- Updated dependencies [87ebae8]
- Updated dependencies [676fadf]
- Updated dependencies [f38925b]
- Updated dependencies [d866bdd]
- Updated dependencies [abd45ee]
- Updated dependencies [a894a9d]
- Updated dependencies [fa926a3]
- Updated dependencies [dd5b072]
- Updated dependencies [c37eea6]
- Updated dependencies [c37eea6]
- Updated dependencies [c37eea6]
- Updated dependencies [1881632]
- Updated dependencies [a020f5f]
- Updated dependencies [7c0c022]
- Updated dependencies [5ee1a1b]
- Updated dependencies [c37eea6]
- Updated dependencies [248019b]
- Updated dependencies [a299121]
- Updated dependencies [be4ca72]
- Updated dependencies [bf1b716]
- Updated dependencies [46271fc]
- Updated dependencies [98fed80]
  - @entro314labs/entro-auth@1.8.0
  - @entro314labs/entro-auth-core@1.8.0
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0

## 1.8.0-rc.14

### Patch Changes

- 5812277: The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.
- Updated dependencies [5812277]
- Updated dependencies [887fef2]
- Updated dependencies [21b2cd0]
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.14
  - @entro314labs/entro-auth@1.8.0-rc.14
  - @entro314labs/entro-auth-core@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- e57df15: Error messages, the error page and the CLI link to this fork's site, `https://auth.entro314.com`, instead of better-auth.com. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.
- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.
- Updated dependencies [4807a38]
- Updated dependencies [f3388cb]
- Updated dependencies [4eb4700]
- Updated dependencies [e57df15]
- Updated dependencies [e57df15]
  - @entro314labs/entro-auth@1.8.0-rc.13
  - @entro314labs/entro-auth-core@1.8.0-rc.13
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.13

## 1.8.0-rc.12

### Patch Changes

- Updated dependencies [79ca663]
- Updated dependencies [0abf312]
- Updated dependencies [e39f5f6]
- Updated dependencies [4df164a]
  - @entro314labs/entro-auth@1.8.0-rc.12
  - @entro314labs/entro-auth-core@1.8.0-rc.12
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.12

## 1.8.0-rc.11

### Patch Changes

- Updated dependencies [77569b5]
  - @entro314labs/entro-auth@1.8.0-rc.11
  - @entro314labs/entro-auth-core@1.8.0-rc.11
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.11

## 1.8.0-rc.10

### Patch Changes

- Updated dependencies [213a2be]
- Updated dependencies [cb6e12c]
- Updated dependencies [a138333]
- Updated dependencies [fb871f6]
  - @entro314labs/entro-auth-core@1.8.0-rc.10
  - @entro314labs/entro-auth@1.8.0-rc.10
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.10

## 1.8.0-rc.9

### Patch Changes

- Updated dependencies [2817297]
  - @entro314labs/entro-auth@1.8.0-rc.9
  - @entro314labs/entro-auth-core@1.8.0-rc.9
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.9

## 1.8.0-rc.8

### Patch Changes

- Updated dependencies [ae332d0]
- Updated dependencies [fc4de49]
- Updated dependencies [f61fac7]
- Updated dependencies [8fe0c2c]
- Updated dependencies [6dcf9ef]
- Updated dependencies [b518971]
- Updated dependencies [642ae31]
- Updated dependencies [de82968]
- Updated dependencies [12be881]
- Updated dependencies [f7392b7]
- Updated dependencies [3ee35de]
- Updated dependencies [8ae4f47]
- Updated dependencies [3235928]
- Updated dependencies [7c29379]
- Updated dependencies [9e0a628]
  - @entro314labs/entro-auth@1.8.0-rc.8
  - @entro314labs/entro-auth-core@1.8.0-rc.8
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.8

## 1.8.0-rc.7

### Patch Changes

- Updated dependencies [fcc3dc7]
- Updated dependencies [730438f]
  - @entro314labs/entro-auth@1.8.0-rc.7
  - @entro314labs/entro-auth-core@1.8.0-rc.7
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.7

## 1.8.0-rc.6

### Patch Changes

- Updated dependencies [88941a0]
- Updated dependencies [826f1b9]
  - @entro314labs/entro-auth@1.8.0-rc.6
  - @entro314labs/entro-auth-core@1.8.0-rc.6
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.6

## 1.8.0-rc.5

### Patch Changes

- eb6d25e: The CLI loads a config that imports `server-only` or `client-only`, or imports a module of the application that does. It used to stop and ask for the import to be taken out first, which a Next.js application cannot do for the modules its config depends on.
- Updated dependencies [1d1d95a]
  - @entro314labs/entro-auth@1.8.0-rc.5
  - @entro314labs/entro-auth-core@1.8.0-rc.5
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.5

## 1.8.0-rc.4

### Patch Changes

- 72bbf12: `init` now recognizes TanStack Start and SolidStart projects by their current package names (`@tanstack/react-start`, `@tanstack/solid-start` and `@solidjs/start`) and writes their route handler. TanStack Start with Solid gets a handler that imports `@tanstack/solid-router` and a Solid auth client. The SolidStart handler is now proposed at `src/routes/api/auth/[...auth].ts`.
- 72bbf12: `init` no longer overwrites an auth config the project already has. When it finds one in a usual location (such as `lib/auth.ts` or `src/lib/auth.ts`), it leaves the file as it is, says so, and skips the database, email and password, and social provider steps that only fed a new config. Before, it replaced the file with a newly generated one, so the existing providers, plugins and database settings were lost.
- 72bbf12: `init` writes a working handler for the Next.js Pages Router. A handler under `pages/` now mounts `toNodeHandler` with Next's body parser turned off, as the Next.js guide shows. Before, it got the App Router handler, which does not work in a Pages Router API route.
- 72bbf12: `init` no longer ends by offering to open an onboarding page on Better Auth's hosted dashboard, a service unrelated to Entro Auth.
- Updated dependencies [3e09550]
  - @entro314labs/entro-auth@1.8.0-rc.4
  - @entro314labs/entro-auth-core@1.8.0-rc.4
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.4

## 1.8.0-rc.3

### Patch Changes

- @entro314labs/entro-auth-core@1.8.0-rc.3
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth@1.8.0-rc.3

## 1.8.0-rc.2

### Patch Changes

- Updated dependencies
  - @entro314labs/entro-auth@1.8.0-rc.2
  - @entro314labs/entro-auth-core@1.8.0-rc.2
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.2

## 1.8.0-rc.1

### Patch Changes

- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
  - @entro314labs/entro-auth@1.8.0-rc.1
  - @entro314labs/entro-auth-core@1.8.0-rc.1
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.1

## 1.8.0-beta.15

### Patch Changes

- Updated dependencies [da73cf4]
- Updated dependencies [f30ca4e]
- Updated dependencies [829cecc]
- Updated dependencies [4cf4177]
- Updated dependencies [4d567db]
- Updated dependencies [ef30781]
- Updated dependencies [4d567db]
- Updated dependencies [318e8de]
- Updated dependencies [f3b8497]
  - @entro314labs/entro-auth@1.8.0-beta.15
  - @entro314labs/entro-auth-core@1.8.0-beta.15
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.15

## 1.8.0-beta.14

### Minor Changes

- 463da57: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.

### Patch Changes

- 82c96de: `generate` says so when it cannot reach the database. For the built-in Kysely adapter the command compares your schema with the live database; when the connection failed it printed the driver's bare error (an empty message for a refused connection) and a stack. It now names the failure, explains why the database has to be reachable, writes no file and exits with 1.
- Updated dependencies [b5e5e5e]
- Updated dependencies [5bc9bdb]
- Updated dependencies [b019ec9]
- Updated dependencies [9925b2b]
- Updated dependencies [463da57]
- Updated dependencies [daec86e]
- Updated dependencies [a27545c]
- Updated dependencies [559ba46]
- Updated dependencies [f5ce0c0]
- Updated dependencies [f565f80]
- Updated dependencies [1b6db14]
- Updated dependencies [5a32f31]
- Updated dependencies [cd6e5d1]
- Updated dependencies [8e29b0b]
- Updated dependencies [edd7646]
- Updated dependencies [f565f80]
  - @entro314labs/entro-auth-core@1.8.0-beta.14
  - @entro314labs/entro-auth@1.8.0-beta.14
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.14

## 1.8.0-beta.13

### Patch Changes

- Updated dependencies [42f78cc]
- Updated dependencies [a6c978b]
  - @entro314labs/entro-auth-core@1.8.0-beta.13
  - @entro314labs/entro-auth@1.8.0-beta.13
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.13

## 1.8.0-beta.12

### Patch Changes

- 002a3e1: The CLI can be run with `pnpm dlx`. Its commands were `@entro314labs/entro-auth` (a package name, not a command name) and `auth`, so `pnpm dlx @entro314labs/entro-auth-cli generate` stopped with `ERR_PNPM_DLX_MULTIPLE_BINS`. They are now `entro-auth`, `entro-auth-cli` and `auth`.
- 6a4d3bd: `auth info` now redacts secrets written in snake_case, kebab-case or uppercase (such as `api_key`), plural names like `authTokens`, private key passphrases, and values nested under a secret such as a private key JWK.
- Updated dependencies [42bf00b]
- Updated dependencies [c92ca95]
- Updated dependencies [f165c71]
- Updated dependencies [f165c71]
- Updated dependencies [8377545]
- Updated dependencies [3a4898a]
- Updated dependencies [42c936c]
- Updated dependencies [3cbe44f]
- Updated dependencies [5c98756]
- Updated dependencies [0ed0d40]
- Updated dependencies [ca0f049]
- Updated dependencies [6a63dd7]
- Updated dependencies [9ba968e]
- Updated dependencies [42c936c]
- Updated dependencies [42c936c]
- Updated dependencies [42c936c]
- Updated dependencies [307a0d7]
- Updated dependencies [63ccba5]
- Updated dependencies [9f75618]
- Updated dependencies [2a01305]
- Updated dependencies [ce07e6b]
- Updated dependencies [69ee3c9]
- Updated dependencies [163ef46]
- Updated dependencies [7c0c022]
- Updated dependencies [abaab55]
  - @entro314labs/entro-auth@1.8.0-beta.12
  - @entro314labs/entro-auth-core@1.8.0-beta.12
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.12

## 1.8.0-beta.11

### Patch Changes

- Updated dependencies [[`08dba6c`](https://github.com/better-auth/better-auth/commit/08dba6c5eed1118a0aa6770c3aab1f3df5e27704), [`4dcff54`](https://github.com/better-auth/better-auth/commit/4dcff5447c470b7531310b41326295da6b4e9aae), [`ca2b94f`](https://github.com/better-auth/better-auth/commit/ca2b94f6d55b6a2ea33dedaa3f1b1684de559713)]:
  - better-auth@1.8.0-beta.11
  - @better-auth/core@1.8.0-beta.11
  - @better-auth/telemetry@1.8.0-beta.11

## 1.8.0-beta.10

### Patch Changes

- Updated dependencies [[`f3e2877`](https://github.com/better-auth/better-auth/commit/f3e28778c84151015e33ecae6695b87a3cf2651e), [`78666e1`](https://github.com/better-auth/better-auth/commit/78666e1070db3664e8cf240f369729091bc95cd1), [`fa54cfd`](https://github.com/better-auth/better-auth/commit/fa54cfd50d83c3f16b520c6ba71f7aa9d8d24569), [`179f2bf`](https://github.com/better-auth/better-auth/commit/179f2bfc4e639138c2682a99c947a59fe392d35a), [`d268e42`](https://github.com/better-auth/better-auth/commit/d268e42683214f1655c051236cb4d6f11ee5489e), [`e2bcd77`](https://github.com/better-auth/better-auth/commit/e2bcd7739c194a70b8bfb3c1dbd1cbe77d3a6bda), [`e69b81b`](https://github.com/better-auth/better-auth/commit/e69b81b9272834091b2683d4873509fdc485f6c4), [`8309b1d`](https://github.com/better-auth/better-auth/commit/8309b1d634fb3cc6c5511e3d3785e42d0fdb3536), [`78666e1`](https://github.com/better-auth/better-auth/commit/78666e1070db3664e8cf240f369729091bc95cd1), [`fa54cfd`](https://github.com/better-auth/better-auth/commit/fa54cfd50d83c3f16b520c6ba71f7aa9d8d24569), [`179f2bf`](https://github.com/better-auth/better-auth/commit/179f2bfc4e639138c2682a99c947a59fe392d35a), [`dd5b072`](https://github.com/better-auth/better-auth/commit/dd5b072bc9f3acc5b270c536d843ef5d011cdf87)]:
  - @better-auth/core@1.8.0-beta.10
  - better-auth@1.8.0-beta.10
  - @better-auth/telemetry@1.8.0-beta.10

## 1.8.0-beta.9

### Patch Changes

- Updated dependencies []:
  - better-auth@1.8.0-beta.9
  - @better-auth/core@1.8.0-beta.9
  - @better-auth/telemetry@1.8.0-beta.9

## 1.8.0-beta.8

### Patch Changes

- Updated dependencies [[`b91d155`](https://github.com/better-auth/better-auth/commit/b91d155bf775b43186bd2c817446c367bdfab657), [`6da60b5`](https://github.com/better-auth/better-auth/commit/6da60b5fb9bd24cc90f5aa1068f734409a21e9aa), [`6da60b5`](https://github.com/better-auth/better-auth/commit/6da60b5fb9bd24cc90f5aa1068f734409a21e9aa), [`2326bad`](https://github.com/better-auth/better-auth/commit/2326bad1607e2e579d366a64d821e6cbecae3be3)]:
  - @better-auth/core@1.8.0-beta.8
  - better-auth@1.8.0-beta.8
  - @better-auth/telemetry@1.8.0-beta.8

## 1.8.0-beta.7

### Patch Changes

- Updated dependencies [[`fb31a1d`](https://github.com/better-auth/better-auth/commit/fb31a1d1196f6e80fe1d8061886a89e10d2f6116)]:
  - better-auth@1.8.0-beta.7
  - @better-auth/core@1.8.0-beta.7
  - @better-auth/telemetry@1.8.0-beta.7

## 1.8.0-beta.6

### Patch Changes

- Updated dependencies []:
  - better-auth@1.8.0-beta.6
  - @better-auth/core@1.8.0-beta.6
  - @better-auth/telemetry@1.8.0-beta.6

## 1.8.0-beta.5

### Patch Changes

- Updated dependencies [[`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda), [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda), [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda), [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda)]:
  - better-auth@1.8.0-beta.5
  - @better-auth/core@1.8.0-beta.5
  - @better-auth/telemetry@1.8.0-beta.5

## 1.8.0-beta.4

### Patch Changes

- Updated dependencies [[`9854901`](https://github.com/better-auth/better-auth/commit/985490110576062305b4ee2d66b3e8595c87380c), [`8b2944c`](https://github.com/better-auth/better-auth/commit/8b2944c7d75146ed2cd1c2214a6ac64e7c25de4c), [`93dd5d1`](https://github.com/better-auth/better-auth/commit/93dd5d102eb16a2c96ab808389af953ec8c7d24d)]:
  - @better-auth/core@1.8.0-beta.4
  - better-auth@1.8.0-beta.4
  - @better-auth/telemetry@1.8.0-beta.4

## 1.8.0-beta.3

### Patch Changes

- Updated dependencies [[`26a2c44`](https://github.com/better-auth/better-auth/commit/26a2c4417413541e2f7418e1ffd6e9e895858828), [`fb7ab26`](https://github.com/better-auth/better-auth/commit/fb7ab26338442f5af2466294b24d75c1e6657233), [`7e635bc`](https://github.com/better-auth/better-auth/commit/7e635bce38e0ef7a7ece88ea9984487596f5d79d), [`5b5093e`](https://github.com/better-auth/better-auth/commit/5b5093e0123e424328b89f022b2c8fbaf4e6a737), [`50dfb4a`](https://github.com/better-auth/better-auth/commit/50dfb4af2e1a2a8fd4ebf874a705a840544e714e), [`41ebe9a`](https://github.com/better-auth/better-auth/commit/41ebe9ab6787cd96f56338bfa18e62faba0e354f), [`7a3a84f`](https://github.com/better-auth/better-auth/commit/7a3a84f3c7418292eabbf8134b20093a1e8bf281), [`3e80e84`](https://github.com/better-auth/better-auth/commit/3e80e84edba5acd7a26df8f6dd64c2575870a028), [`b460b45`](https://github.com/better-auth/better-auth/commit/b460b45d61af03e29bf7cdf6ff9cf94c1832f9ae), [`4e13e16`](https://github.com/better-auth/better-auth/commit/4e13e16c6d67e33baea7f769c88eed494b44be01), [`a9aa12e`](https://github.com/better-auth/better-auth/commit/a9aa12ee639cef37bfdfbe817b58c5f0d57dddf2), [`a7d4b48`](https://github.com/better-auth/better-auth/commit/a7d4b4841fe1e2159ddfbc36fd6eb82663b7a980), [`94c73d4`](https://github.com/better-auth/better-auth/commit/94c73d4a8338622e3f306fb37e8f500429512226), [`cbf3a97`](https://github.com/better-auth/better-auth/commit/cbf3a97902f8d0a2965aac284eaba3d631b88211), [`efabf96`](https://github.com/better-auth/better-auth/commit/efabf960a8dcc3fdac58492187ebbfd0f4e578f1), [`959a9c6`](https://github.com/better-auth/better-auth/commit/959a9c697ac89d4d727981272de260850c02c12d)]:
  - @better-auth/core@1.8.0-beta.3
  - better-auth@1.8.0-beta.3
  - @better-auth/telemetry@1.8.0-beta.3

## 1.8.0-beta.2

### Patch Changes

- Updated dependencies [[`19850f2`](https://github.com/better-auth/better-auth/commit/19850f27fdbc2356ca9d4f658b184d79dc84899c), [`73f87f6`](https://github.com/better-auth/better-auth/commit/73f87f6f19173b1a9bc3946aa0591b6ca6392fd5), [`9acad1f`](https://github.com/better-auth/better-auth/commit/9acad1fb6a5a4eee85663a5adbe5f1452367532c), [`d46e6ca`](https://github.com/better-auth/better-auth/commit/d46e6cad47e957d4807d54003270400c6c16ba0b), [`1f46266`](https://github.com/better-auth/better-auth/commit/1f462662b99e0d74b3501301c0a2fe685be3ac6f), [`3ddca15`](https://github.com/better-auth/better-auth/commit/3ddca15ecc7fd8affed72d07f64e560499298a83), [`badd3a0`](https://github.com/better-auth/better-auth/commit/badd3a01ff7313dcf147cf79f3df38f2633591e9), [`1904e6f`](https://github.com/better-auth/better-auth/commit/1904e6f9bbd80a483ef8bbca4da7052b6ce4d75a), [`be4ca72`](https://github.com/better-auth/better-auth/commit/be4ca72155f4c57ca6fa81e7d0dfb42869e279bb), [`98fed80`](https://github.com/better-auth/better-auth/commit/98fed8094453b2004271a81f0df770e694279d8c)]:
  - @better-auth/core@1.8.0-beta.2
  - better-auth@1.8.0-beta.2
  - @better-auth/telemetry@1.8.0-beta.2

## 1.8.0-beta.1

### Patch Changes

- Updated dependencies [[`7404879`](https://github.com/better-auth/better-auth/commit/740487984baa0a84ab7fbdb8ac52f7f126edf3cb)]:
  - better-auth@1.8.0-beta.1
  - @better-auth/core@1.8.0-beta.1
  - @better-auth/telemetry@1.8.0-beta.1

## 1.8.0-beta.0

### Patch Changes

- Updated dependencies [[`5fd850f`](https://github.com/better-auth/better-auth/commit/5fd850f926a9500219d14d13adc5cbd2436d105e), [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf), [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf), [`034da07`](https://github.com/better-auth/better-auth/commit/034da07dbe92a0ce0ef735f2f31baff756cc25d1)]:
  - better-auth@1.8.0-beta.0
  - @better-auth/core@1.8.0-beta.0
  - @better-auth/telemetry@1.8.0-beta.0

## 1.7.27

### Patch Changes

- Updated dependencies [[`1ab8e21`](https://github.com/better-auth/better-auth/commit/1ab8e21f47f5f96913dc532c08898291092038f6), [`c6fd56d`](https://github.com/better-auth/better-auth/commit/c6fd56d0e38d9122a65a276148c40b00cfbc845e), [`5956cb7`](https://github.com/better-auth/better-auth/commit/5956cb7632eaf104eff9b281dcd6e058609b59ca), [`00f5017`](https://github.com/better-auth/better-auth/commit/00f50170626a6ab501120badade36dbcf251520a), [`d0a8cab`](https://github.com/better-auth/better-auth/commit/d0a8cabc1a46d0ac6ec0a59d870f1ece1bd1d39f), [`559c837`](https://github.com/better-auth/better-auth/commit/559c837ffad761dd085ef732e886a2a4d72150a3), [`ac7c317`](https://github.com/better-auth/better-auth/commit/ac7c3175417601778aa2d4786babe8af6d5673fa), [`d0a8cab`](https://github.com/better-auth/better-auth/commit/d0a8cabc1a46d0ac6ec0a59d870f1ece1bd1d39f)]:
  - better-auth@1.7.27
  - @better-auth/core@1.7.27
  - @better-auth/telemetry@1.7.27

## 1.7.26

### Patch Changes

- Updated dependencies [[`ddcb9a2`](https://github.com/better-auth/better-auth/commit/ddcb9a25e32ced7ba7528d6a2ca04e9705c51a61), [`836b13e`](https://github.com/better-auth/better-auth/commit/836b13e6d5bebf6b1fec37eab69714c0009943bb), [`54c1b69`](https://github.com/better-auth/better-auth/commit/54c1b693c64f85ba602584d2f6524fca961fb4e7), [`d34e6b1`](https://github.com/better-auth/better-auth/commit/d34e6b130e45ed1b99ad4d49573ca875ab7f2dbf), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`ae6584c`](https://github.com/better-auth/better-auth/commit/ae6584c7da944b1bd2f103b322d82784a1f7117c), [`de4ccfd`](https://github.com/better-auth/better-auth/commit/de4ccfd082c9cd419fd8434444c7e3500d49c503), [`d34e6b1`](https://github.com/better-auth/better-auth/commit/d34e6b130e45ed1b99ad4d49573ca875ab7f2dbf)]:
  - @better-auth/core@1.7.26
  - better-auth@1.7.26
  - @better-auth/telemetry@1.7.26

## 1.7.25

### Patch Changes

- Updated dependencies [[`69e14d8`](https://github.com/better-auth/better-auth/commit/69e14d89b856c95ea0998869c9cb8742d483a808), [`2a8750b`](https://github.com/better-auth/better-auth/commit/2a8750b285725a45ff58b0f43487afb796c854e9), [`75c0821`](https://github.com/better-auth/better-auth/commit/75c0821fa61c8ed0ea20f1027d5ad42d16e0daae), [`ad07edd`](https://github.com/better-auth/better-auth/commit/ad07edda1bcb4b5e40368989aa70801839a5926b)]:
  - @better-auth/core@1.7.25
  - better-auth@1.7.25
  - @better-auth/telemetry@1.7.25

## 1.7.24

### Patch Changes

- Updated dependencies [[`0597f4c`](https://github.com/better-auth/better-auth/commit/0597f4c2f3e576c90e22866bfcf81384c7af308f), [`b77e783`](https://github.com/better-auth/better-auth/commit/b77e7834123ce5431af6467b3c758d01a2c9bb92)]:
  - @better-auth/core@1.7.24
  - better-auth@1.7.24
  - @better-auth/telemetry@1.7.24

## 1.7.23

### Patch Changes

- Updated dependencies [[`cfa73e9`](https://github.com/better-auth/better-auth/commit/cfa73e90fae636f22179b933c29171bada503515), [`d6e9bbd`](https://github.com/better-auth/better-auth/commit/d6e9bbdbb71a2472fac387bfabacf7c1cbfe4f26), [`c10b35d`](https://github.com/better-auth/better-auth/commit/c10b35da7383ddefe1710190a100dabb7283803e)]:
  - @better-auth/core@1.7.23
  - better-auth@1.7.23
  - @better-auth/telemetry@1.7.23

## 1.7.22

### Patch Changes

- Updated dependencies [[`80c407b`](https://github.com/better-auth/better-auth/commit/80c407b7ca15d70b734a68b048dfbd22614c2242), [`d32a30a`](https://github.com/better-auth/better-auth/commit/d32a30af372591f42b06a396755d38c0c76d4f28), [`80c407b`](https://github.com/better-auth/better-auth/commit/80c407b7ca15d70b734a68b048dfbd22614c2242), [`946177e`](https://github.com/better-auth/better-auth/commit/946177e509ce1cb0010bfd98562609f72abe4da7), [`d210421`](https://github.com/better-auth/better-auth/commit/d210421a26ef7f7728ea7e668bba755b3003fe37), [`6536174`](https://github.com/better-auth/better-auth/commit/6536174213f63a8d544cd0d018659515bab5f8ad), [`485567e`](https://github.com/better-auth/better-auth/commit/485567e2c9d594a35810cfdfe07247e8cb744e24), [`ec3047d`](https://github.com/better-auth/better-auth/commit/ec3047da814ec22294573db6d9cdde3ba616992a), [`262adc0`](https://github.com/better-auth/better-auth/commit/262adc0e76969fe04ef9355d1c77972bd5f0a1a8), [`e9d8e59`](https://github.com/better-auth/better-auth/commit/e9d8e5977cb37ab1aa3824f1bb67b5c99a444e9b), [`d521343`](https://github.com/better-auth/better-auth/commit/d521343fc3e3c8a27ff63b7a62551459e85de38c), [`71052af`](https://github.com/better-auth/better-auth/commit/71052af880e62e2a3ce8e4a200880e020c309348), [`79219b4`](https://github.com/better-auth/better-auth/commit/79219b4f8e8b4cff0e184333fc46ef64e3c47e2e), [`79219b4`](https://github.com/better-auth/better-auth/commit/79219b4f8e8b4cff0e184333fc46ef64e3c47e2e)]:
  - better-auth@1.7.22
  - @better-auth/core@1.7.22
  - @better-auth/telemetry@1.7.22

## 1.7.21

### Patch Changes

- Updated dependencies [[`4739122`](https://github.com/better-auth/better-auth/commit/4739122fa67c77cde71c4d1b60d84483fc1bf11b), [`a277020`](https://github.com/better-auth/better-auth/commit/a277020fa3f0f379e153d008daad64267dc39227), [`1c3410a`](https://github.com/better-auth/better-auth/commit/1c3410a5c3af5bb93505c8da3671f538b286d6b1), [`9105261`](https://github.com/better-auth/better-auth/commit/91052614cb82051d19d4290c09aaaf2059585ede), [`c3a94c5`](https://github.com/better-auth/better-auth/commit/c3a94c546af3c3bf4573f254b666facb4a94fc2d), [`9b40ac6`](https://github.com/better-auth/better-auth/commit/9b40ac62af33d16952778bc3acfc0dc86d25a84a), [`b0ced9d`](https://github.com/better-auth/better-auth/commit/b0ced9d2576db02f5c41b493e07e847d5a260e4d), [`5c12074`](https://github.com/better-auth/better-auth/commit/5c120747e4d5ab37f1fa71fee11653ade82739bc), [`1a79da5`](https://github.com/better-auth/better-auth/commit/1a79da50672c8a7ccea89c93b11b25aea86262be), [`2d10ae7`](https://github.com/better-auth/better-auth/commit/2d10ae733eacab919ce13413ac9e840f2ea7f1c6), [`e64f624`](https://github.com/better-auth/better-auth/commit/e64f62427300a1fb6885c0ceb494818f77684a82), [`ef4d4f7`](https://github.com/better-auth/better-auth/commit/ef4d4f7dc457fc78b0414e9c6a60827a7a3eab0e)]:
  - @better-auth/core@1.7.21
  - better-auth@1.7.21
  - @better-auth/telemetry@1.7.21

## 1.7.20

### Patch Changes

- Updated dependencies [[`a3f50d0`](https://github.com/better-auth/better-auth/commit/a3f50d064dd3bd1ee8a83a687ea54428aaec8997)]:
  - @better-auth/core@1.7.20
  - better-auth@1.7.20
  - @better-auth/telemetry@1.7.20

## 1.7.19

### Patch Changes

- [#12305](https://github.com/better-auth/better-auth/pull/12305) [`de6ef28`](https://github.com/better-auth/better-auth/commit/de6ef28b86c002c3a3683861d803daf482ec603f) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed CLI errors that printed a stack trace instead of the cause. Config and database errors now show their message, a mistyped `--config` path says the file doesn't exist, and `auth mcp` and `auth ai` no longer report success after a failed step.

- [#12275](https://github.com/better-auth/better-auth/pull/12275) [`56a849b`](https://github.com/better-auth/better-auth/commit/56a849bb7c9aee7c786616cb2a143d71d1d66673) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed the CLI exiting with code 0 after a canceled or failed run, so scripts no longer continue as if it succeeded. Canceling a prompt or pressing Ctrl+C now exits with 130, and failures such as a missing configuration file or a failed `auth mcp` setup exit with 1.

- [#12286](https://github.com/better-auth/better-auth/pull/12286) [`9a5b6ac`](https://github.com/better-auth/better-auth/commit/9a5b6acda7bbe22324d32709b5b8fac2c01b7eda) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed CLI commands hanging or exiting with code 0 at a prompt in CI or without a terminal. They now exit with code 2 and name what they need instead, such as `--yes`. Prompts now appear on stderr, so redirecting stdout no longer hides them.

- [#12287](https://github.com/better-auth/better-auth/pull/12287) [`6a32d8e`](https://github.com/better-auth/better-auth/commit/6a32d8e69604825269151b763e8bf6e840273446) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed CLI notices mixing into the output of `auth info` and `auth secret`. `auth info --json --copy` now prints valid JSON, and `auth secret` prints only the `BETTER_AUTH_SECRET` line on stdout. Messages from `auth login` and `auth logout` now go to stderr, and `auth info` shows its tips only in an interactive terminal.

- Updated dependencies [[`a10121d`](https://github.com/better-auth/better-auth/commit/a10121d33cfccc525c79777319288d220940164b), [`c41f8ff`](https://github.com/better-auth/better-auth/commit/c41f8ff08755c4b493a82b89d5f4555a4998c122), [`e786566`](https://github.com/better-auth/better-auth/commit/e786566dc553b3e21a9bdec0e7c4777dfb51bacf), [`ac778b7`](https://github.com/better-auth/better-auth/commit/ac778b70e9c35ce3fb13014fe7122f8faa1cd178), [`5eb69d8`](https://github.com/better-auth/better-auth/commit/5eb69d8371aac809c81b16b08f82f05a448c5583), [`8412a5f`](https://github.com/better-auth/better-auth/commit/8412a5f43b724648b3faaa452bec0a6ba8e01765), [`4b0327b`](https://github.com/better-auth/better-auth/commit/4b0327bfa363395fdba24bd51bdf18668e62657d), [`2d5ef64`](https://github.com/better-auth/better-auth/commit/2d5ef64daee607af5ff2175262dc387a767f7e35), [`5f0a0fc`](https://github.com/better-auth/better-auth/commit/5f0a0fcef3b15ea4a657a08a46b71df96ada77cc), [`89e74b8`](https://github.com/better-auth/better-auth/commit/89e74b81e554e2a4edc5bf925adad59dfdace734), [`525bd7a`](https://github.com/better-auth/better-auth/commit/525bd7a7d866012c88f0fff2c488d352a6eb8f2e), [`34ee100`](https://github.com/better-auth/better-auth/commit/34ee1008d8269d32b875e2743b9805090863f2f4), [`23a60a3`](https://github.com/better-auth/better-auth/commit/23a60a31f42ab9f78f3db976d232df37f8414e9d), [`29e45f8`](https://github.com/better-auth/better-auth/commit/29e45f84d5946a002330b56dc07600a156984a2c)]:
  - better-auth@1.7.19
  - @better-auth/core@1.7.19
  - @better-auth/telemetry@1.7.19

## 1.7.18

### Patch Changes

- Updated dependencies [[`9e2a0ec`](https://github.com/better-auth/better-auth/commit/9e2a0ecbe7c976a291d214f8e709cfd1f7619c65), [`85f4342`](https://github.com/better-auth/better-auth/commit/85f4342472522e91c7a263184962b55d5586778e), [`9342a73`](https://github.com/better-auth/better-auth/commit/9342a73e3635719011828c798e276c0f908792de), [`278bb28`](https://github.com/better-auth/better-auth/commit/278bb28191fbf16a4df38fce434727c4950991bd)]:
  - better-auth@1.7.18
  - @better-auth/core@1.7.18
  - @better-auth/telemetry@1.7.18

## 1.7.17

### Patch Changes

- Updated dependencies [[`b6a87ad`](https://github.com/better-auth/better-auth/commit/b6a87ad96f443805eef45f20feed37f867a5f6a7), [`cff7c1c`](https://github.com/better-auth/better-auth/commit/cff7c1ceda1fb4446b033b897c84d3cff92c2019), [`16aa412`](https://github.com/better-auth/better-auth/commit/16aa41252139533922a4f6324d9a83f36e160eeb), [`9150314`](https://github.com/better-auth/better-auth/commit/9150314da38bfe1d0da718db1e828a41c21f5d3f), [`f5be351`](https://github.com/better-auth/better-auth/commit/f5be35166ea9f1d2ea81b9eb2d42e36db0d04e69), [`98bcd98`](https://github.com/better-auth/better-auth/commit/98bcd9849c3e392f70d15e768795279109d7c90e), [`fbff537`](https://github.com/better-auth/better-auth/commit/fbff53792533ef5b9b96a6457d77bd71aff8e071)]:
  - better-auth@1.7.17
  - @better-auth/core@1.7.17
  - @better-auth/telemetry@1.7.17

## 1.7.16

### Patch Changes

- Updated dependencies [[`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e)]:
  - better-auth@1.7.16
  - @better-auth/core@1.7.16
  - @better-auth/telemetry@1.7.16

## 1.7.15

### Patch Changes

- [#12111](https://github.com/better-auth/better-auth/pull/12111) [`ace1f27`](https://github.com/better-auth/better-auth/commit/ace1f27794c0a4c213144690a4cf705232e9fb6b) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth ai` no longer overwrites an MCP config file it cannot parse, such as one with comments or trailing commas. It leaves the file unchanged and prints the config to add manually.

- [#12110](https://github.com/better-auth/better-auth/pull/12110) [`9dddbf4`](https://github.com/better-auth/better-auth/commit/9dddbf4f60b459a9dff065a3e8e738e861628982) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth login` and `auth logout` now run directly instead of re-launching the CLI through `npx auth@latest` in an endless loop.

- [#12148](https://github.com/better-auth/better-auth/pull/12148) [`1f0bde1`](https://github.com/better-auth/better-auth/commit/1f0bde1fdbee14b2e281dad2a0a3dcbf129b4995) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth init` no longer hangs when it runs the database migration, and no longer prints a debug line for path aliases.

- [#12118](https://github.com/better-auth/better-auth/pull/12118) [`514f8a2`](https://github.com/better-auth/better-auth/commit/514f8a2f970f11a7606e1533db40b867326e11e7) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth init` now generates an `app/routes/api.auth.$.ts` resource route that mounts `auth.handler` for Remix and React Router v7 projects, instead of a second auth instance with an unsupported database option.

- Updated dependencies [[`7769e91`](https://github.com/better-auth/better-auth/commit/7769e91a3e126335f0a67c08d40ec5a4723bfd36), [`3f17193`](https://github.com/better-auth/better-auth/commit/3f17193023ed76a174a1564352cf0cbb7cddb948), [`804ba8a`](https://github.com/better-auth/better-auth/commit/804ba8aa3a07b8840804960f24ec93c0ff61ce11), [`1391673`](https://github.com/better-auth/better-auth/commit/1391673e2cdba75240dd6ff67f7de94b72076449), [`f63fb0e`](https://github.com/better-auth/better-auth/commit/f63fb0ec275d4ed810fbe2561af8d839c7b5f069), [`9ef0c5b`](https://github.com/better-auth/better-auth/commit/9ef0c5bda9c5ebc46d2c5d93fc0874893d1c6256), [`4cdcb1c`](https://github.com/better-auth/better-auth/commit/4cdcb1c002c1e13ca3aeca1e1d88be46b17dcbb9), [`6e7fa27`](https://github.com/better-auth/better-auth/commit/6e7fa279a52e5e31091e6bda78ab5d56a5c50d24), [`264de2b`](https://github.com/better-auth/better-auth/commit/264de2b8974277e7a9eb8bef3a4e2ca1eef8e68a)]:
  - better-auth@1.7.15
  - @better-auth/core@1.7.15
  - @better-auth/telemetry@1.7.15

## 1.7.14

### Patch Changes

- Updated dependencies [[`d2cb7f5`](https://github.com/better-auth/better-auth/commit/d2cb7f56ca2e9faa9b1522117570c438aa367484), [`2947ab7`](https://github.com/better-auth/better-auth/commit/2947ab76c3a141f205813de9201661ee21e327c2)]:
  - better-auth@1.7.14
  - @better-auth/core@1.7.14
  - @better-auth/telemetry@1.7.14

## 1.7.13

### Patch Changes

- Updated dependencies [[`2712441`](https://github.com/better-auth/better-auth/commit/2712441e355204389c88a7eb546974cce1936b5f), [`1cf4b2c`](https://github.com/better-auth/better-auth/commit/1cf4b2c8f5bffdbdb101f11a6fefedbab6cf2994), [`9cb95fe`](https://github.com/better-auth/better-auth/commit/9cb95fe3d0f5b3bdd08522b42ef362739dc1597a)]:
  - @better-auth/core@1.7.13
  - better-auth@1.7.13
  - @better-auth/telemetry@1.7.13

## 1.7.12

### Patch Changes

- Updated dependencies [[`681aa5c`](https://github.com/better-auth/better-auth/commit/681aa5c4439a5845e027d41eda01b84acc9c58b6), [`4bc78ba`](https://github.com/better-auth/better-auth/commit/4bc78baa83aecea47ff30062d68820a578efeed3), [`876608d`](https://github.com/better-auth/better-auth/commit/876608da86036d9ca4b5c2a37ed0b01e29264e52), [`fb48619`](https://github.com/better-auth/better-auth/commit/fb48619083d292639797eaa3c7168a010f1e3308), [`681aa5c`](https://github.com/better-auth/better-auth/commit/681aa5c4439a5845e027d41eda01b84acc9c58b6), [`083a743`](https://github.com/better-auth/better-auth/commit/083a74329be51ed35c1981524f9c543984f08bd3), [`b18e3b8`](https://github.com/better-auth/better-auth/commit/b18e3b8fdfe3d6a03bfdf18b34ed8667459d85dd), [`492134a`](https://github.com/better-auth/better-auth/commit/492134aeba6707bdfb371cf8ef817c945d6fb44f)]:
  - @better-auth/core@1.7.12
  - better-auth@1.7.12
  - @better-auth/telemetry@1.7.12

## 1.7.11

### Patch Changes

- Updated dependencies [[`ce96569`](https://github.com/better-auth/better-auth/commit/ce965696d1f8695e96e6b88490fc8ea2f8ab78ae), [`2f6ca3f`](https://github.com/better-auth/better-auth/commit/2f6ca3f370e80081d911a5e95a39393920b6d22e), [`bd65db0`](https://github.com/better-auth/better-auth/commit/bd65db02c1e7c854dc6090bd1e3885fc0cd55ec8), [`37a75c9`](https://github.com/better-auth/better-auth/commit/37a75c95d148e0db4f29f30cabcd2ceb26bc7085), [`dfd8dd2`](https://github.com/better-auth/better-auth/commit/dfd8dd287a4cfeb1d3541bb4e004e8f33edce15f)]:
  - @better-auth/core@1.7.11
  - better-auth@1.7.11
  - @better-auth/telemetry@1.7.11

## 1.7.10

### Patch Changes

- Updated dependencies [[`fedd055`](https://github.com/better-auth/better-auth/commit/fedd05586c5a7ee2eb6b8d16b88b08dfb7e16a89), [`eebd47a`](https://github.com/better-auth/better-auth/commit/eebd47a0e7103caae35e4ac46971e293d1579594), [`bbd0a19`](https://github.com/better-auth/better-auth/commit/bbd0a19c30fc384213d1e98b9a8a54a903a0b574), [`09d07e6`](https://github.com/better-auth/better-auth/commit/09d07e6feac8c0173551c9cbaee222d403c31fd9), [`eaecb72`](https://github.com/better-auth/better-auth/commit/eaecb7229eeef5cfd763477b12f7dd2e44b89e51), [`88c9a37`](https://github.com/better-auth/better-auth/commit/88c9a378562fcb240085bd803a243062e2d28f47), [`0cf1f7c`](https://github.com/better-auth/better-auth/commit/0cf1f7c6bc7b9870b276fdf7d9f5c38af6dbaa30), [`414e845`](https://github.com/better-auth/better-auth/commit/414e845f128011369b451a3ffd15d8d314351cdb)]:
  - @better-auth/core@1.7.10
  - better-auth@1.7.10
  - @better-auth/telemetry@1.7.10

## 1.7.9

### Patch Changes

- Updated dependencies [[`6edaa61`](https://github.com/better-auth/better-auth/commit/6edaa61e629625909a97d191809473030f24a2b6)]:
  - better-auth@1.7.9
  - @better-auth/core@1.7.9
  - @better-auth/telemetry@1.7.9

## 1.7.8

### Patch Changes

- Updated dependencies [[`4175b34`](https://github.com/better-auth/better-auth/commit/4175b34a8f70d5abb542ac7fc205dc42f564c03a), [`b1cfc1e`](https://github.com/better-auth/better-auth/commit/b1cfc1ec1e006a52654c5441422fa26c240ee123), [`435645e`](https://github.com/better-auth/better-auth/commit/435645e5eb6fcd0a3a9a2bbd1fd486f47ff4c4cc), [`678c555`](https://github.com/better-auth/better-auth/commit/678c555beb533c1416c1411a0d77129de2e97d31), [`193efff`](https://github.com/better-auth/better-auth/commit/193efff3d290740b1fd7c564b4b9b6f18343d05e), [`369176e`](https://github.com/better-auth/better-auth/commit/369176e7f6201b4170269991bd3a14d3722eda41), [`352d04c`](https://github.com/better-auth/better-auth/commit/352d04c8eb40c597a54da8667d68e05a1cb69426), [`e9d9921`](https://github.com/better-auth/better-auth/commit/e9d99212174c231559b8f75679fc0464dfd4345f), [`e78f15a`](https://github.com/better-auth/better-auth/commit/e78f15aa316bedeaf53a654bb07d4a222ca5e578), [`1bd5c37`](https://github.com/better-auth/better-auth/commit/1bd5c37884f95766c737e35f4be86dfb46d31d36), [`766cfb3`](https://github.com/better-auth/better-auth/commit/766cfb3f42f08665bd52b25b035d0041f000373d), [`60525e0`](https://github.com/better-auth/better-auth/commit/60525e08fd8f4c10385bcd9f215224a2144ef94a), [`c46992f`](https://github.com/better-auth/better-auth/commit/c46992f6ce548fad0f26f5f07dc8525893e8196c), [`916ef5c`](https://github.com/better-auth/better-auth/commit/916ef5c5307103d9bea44446a40da5d31de2b3fe), [`1d95ebf`](https://github.com/better-auth/better-auth/commit/1d95ebf3fe9a788d9b6566495e0016e60d1fd7fd), [`6214610`](https://github.com/better-auth/better-auth/commit/62146108c70bbba57aab034bc79f98f016147e78), [`c68b2cd`](https://github.com/better-auth/better-auth/commit/c68b2cd8a5a03012ea77071ce74a7708210ea5a9), [`2627237`](https://github.com/better-auth/better-auth/commit/2627237fae3d02c53b3ba68b3812cbc31905a24b), [`3d1f008`](https://github.com/better-auth/better-auth/commit/3d1f008ae381dec01751725b7422985c84c74aae), [`67743ed`](https://github.com/better-auth/better-auth/commit/67743ed6e8d873114b723fc5c196aea17a870509), [`f0ce580`](https://github.com/better-auth/better-auth/commit/f0ce580fbdfd62bba262fb5c3625736197fd0eac), [`c46d2a6`](https://github.com/better-auth/better-auth/commit/c46d2a6ac4442b2b9d2f301619a9f1b9ef400f55), [`07a0938`](https://github.com/better-auth/better-auth/commit/07a09389ef00c0fc322983f2eca463194c642865), [`92dfcea`](https://github.com/better-auth/better-auth/commit/92dfceaa14c287543f7cf62239641f4f7406cfb2), [`e15625f`](https://github.com/better-auth/better-auth/commit/e15625ff382a2dd9ea41e7d142d4098f6a8715a2), [`a9f455d`](https://github.com/better-auth/better-auth/commit/a9f455d586f4124bf8c544345f47130a93580103), [`9725f1b`](https://github.com/better-auth/better-auth/commit/9725f1b361a0b5db8a1b519e3c5aacae3ed2fb98)]:
  - better-auth@1.7.8
  - @better-auth/core@1.7.8
  - @better-auth/telemetry@1.7.8

## 1.7.7

### Patch Changes

- Updated dependencies [[`4186e36`](https://github.com/better-auth/better-auth/commit/4186e36d1505f881585dea03353a4fc4ff864474), [`8620aa9`](https://github.com/better-auth/better-auth/commit/8620aa94fdb9e158824cbba0d0fcf364143c56fe), [`55cb92e`](https://github.com/better-auth/better-auth/commit/55cb92e940e6ac26e746bbb06b92c445050cdb09), [`69defbc`](https://github.com/better-auth/better-auth/commit/69defbcabae430ca48e4ff1088c52a051566905e), [`ac54bfd`](https://github.com/better-auth/better-auth/commit/ac54bfd67821a7607533af2059858b12bc54e26a), [`ac54bfd`](https://github.com/better-auth/better-auth/commit/ac54bfd67821a7607533af2059858b12bc54e26a)]:
  - better-auth@1.7.7
  - @better-auth/core@1.7.7
  - @better-auth/telemetry@1.7.7

## 1.7.6

### Patch Changes

- [#11314](https://github.com/better-auth/better-auth/pull/11314) [`dcaa5a7`](https://github.com/better-auth/better-auth/commit/dcaa5a7869d83204a5cdac5ca2092a8fd218f062) Thanks [@bytaesu](https://github.com/bytaesu)! - Add read-only `check` and `check schema` commands to validate the configured adapter schema on demand.

- Updated dependencies [[`af88385`](https://github.com/better-auth/better-auth/commit/af883851ae9c3b55c0d8240fabea3dc797cd5cd0), [`2fa501c`](https://github.com/better-auth/better-auth/commit/2fa501cdf9e022d5f7241fabce1a67f1828d777b), [`d41e2ca`](https://github.com/better-auth/better-auth/commit/d41e2caf1a5bf09afc916087b739e0a5d00ab5c5), [`3d0efa3`](https://github.com/better-auth/better-auth/commit/3d0efa308d575c4aa184d65deaf29f2626add8fd), [`631ac29`](https://github.com/better-auth/better-auth/commit/631ac296a55ccecf51a7995e89a3e528a5f782da), [`8853419`](https://github.com/better-auth/better-auth/commit/88534192c1d0fd62b108b568243a134e6df61ab1), [`2ee1545`](https://github.com/better-auth/better-auth/commit/2ee1545f244d87e5edd6a003b48b90a5539f8afa), [`fc45d08`](https://github.com/better-auth/better-auth/commit/fc45d08b26ac8e433fc7899a12be392cc52735ba)]:
  - better-auth@1.7.6
  - @better-auth/core@1.7.6
  - @better-auth/telemetry@1.7.6

## 1.7.5

### Patch Changes

- Updated dependencies [[`e56c45b`](https://github.com/better-auth/better-auth/commit/e56c45bddb8ca859175a47ab345b6c6dcc6da5d7), [`8d37cc3`](https://github.com/better-auth/better-auth/commit/8d37cc3b7732a04908b28d8abb7f010a286d6c43), [`348fc26`](https://github.com/better-auth/better-auth/commit/348fc26c9904d800cd471947ba98abb5e8431b60), [`cb627eb`](https://github.com/better-auth/better-auth/commit/cb627ebeb174d9a35ccc79018110bbc7a50a6fb8), [`dae97ed`](https://github.com/better-auth/better-auth/commit/dae97ed932a084a11faa96a2e1abf052fc85d2ea), [`133f6a2`](https://github.com/better-auth/better-auth/commit/133f6a27175ba21193742564d94aebfc9ec89920)]:
  - better-auth@1.7.5
  - @better-auth/core@1.7.5
  - @better-auth/telemetry@1.7.5

## 1.7.4

### Patch Changes

- Updated dependencies [[`3ff842a`](https://github.com/better-auth/better-auth/commit/3ff842ab7fdf60746b5d7bd8c27becd2d0a79c2e), [`3f890eb`](https://github.com/better-auth/better-auth/commit/3f890eb631e0278045b3b5b40d29b11bd9d4c332), [`c1756a2`](https://github.com/better-auth/better-auth/commit/c1756a22745d4580425559b8800acc6e9a70e30f), [`9b9638e`](https://github.com/better-auth/better-auth/commit/9b9638ec99057ade649280fa1447408238158f1c)]:
  - @better-auth/core@1.7.4
  - better-auth@1.7.4
  - @better-auth/telemetry@1.7.4

## 1.7.3

### Patch Changes

- [#11100](https://github.com/better-auth/better-auth/pull/11100) [`b489373`](https://github.com/better-auth/better-auth/commit/b4893737325a8b1073a40aa25b3111b38d579a16) Thanks [@bytaesu](https://github.com/bytaesu)! - Add Codex as a supported target for configuring the Better Auth documentation MCP server.

- [#11179](https://github.com/better-auth/better-auth/pull/11179) [`352d012`](https://github.com/better-auth/better-auth/commit/352d012bd54e613782bf4af22aae24443541c77c) Thanks [@bytaesu](https://github.com/bytaesu)! - Validate Drizzle schema objects and generated Prisma client models during initialization, including in production, and report mismatches with guidance for fixing them. These checks do not query the database and cannot detect unapplied migrations.

  For Prisma clients whose model metadata omits nullability, `auth generate` reports required fields that Better Auth never writes by reading the existing Prisma schema. Set `advanced.database.validateSchema: false` to disable runtime validation.

- [#11140](https://github.com/better-auth/better-auth/pull/11140) [`b95b7b3`](https://github.com/better-auth/better-auth/commit/b95b7b31e70a20f644bc5f8ff404b43832a8d019) Thanks [@bytaesu](https://github.com/bytaesu)! - Allow `auth init` to finish when a generated setup has no dependencies in one of its install groups, and preserve useful package-manager output when an installation fails.

- [#9908](https://github.com/better-auth/better-auth/pull/9908) [`76d311f`](https://github.com/better-auth/better-auth/commit/76d311f4b94799496ddfc0be7d03db1731f4b2a6) Thanks [@harshil1712](https://github.com/harshil1712)! - Add Cloudflare as a built-in social provider, with support for client-secret authentication and PKCE clients without a secret.

- [#11178](https://github.com/better-auth/better-auth/pull/11178) [`be0e007`](https://github.com/better-auth/better-auth/commit/be0e007e20ea310aa533acf49edfae34cfc797a9) Thanks [@bytaesu](https://github.com/bytaesu)! - Report missing tables, missing columns, and required columns Better Auth never writes during initialization, with guidance for fixing them. Kysely checks the live database schema. Authentication requests await the same check and are rejected if the schema does not match.

  Validation is enabled by default, including in production. Set `advanced.database.validateSchema: false` to disable runtime validation. `auth migrate` refuses to apply changes when required unwritten columns need manual repair.

- [#11126](https://github.com/better-auth/better-auth/pull/11126) [`5024647`](https://github.com/better-auth/better-auth/commit/5024647392141b41cc9a05e1e3112a2bae5fcb15) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth info` now reports installed package versions instead of declared dependency specifiers, including catalog and workspace references.

- [#11127](https://github.com/better-auth/better-auth/pull/11127) [`8bb6847`](https://github.com/better-auth/better-auth/commit/8bb68479f53b14853a086f15402211606968ea72) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth upgrade` now skips non-semver dependency specifiers, including pnpm catalogs, with a clear warning instead of crashing.

- Updated dependencies [[`3660f06`](https://github.com/better-auth/better-auth/commit/3660f062d6e7a9b02e3fc8eee5b99482117ebba0), [`5bd7096`](https://github.com/better-auth/better-auth/commit/5bd709640a14e03972420bbfe778e3c732df80d5), [`352d012`](https://github.com/better-auth/better-auth/commit/352d012bd54e613782bf4af22aae24443541c77c), [`7ec7146`](https://github.com/better-auth/better-auth/commit/7ec71461f1b3dcc0f9852ced5cc1ed7252ded4f2), [`76d311f`](https://github.com/better-auth/better-auth/commit/76d311f4b94799496ddfc0be7d03db1731f4b2a6), [`3e9e197`](https://github.com/better-auth/better-auth/commit/3e9e19746e609004da31bea3356c0059611d9ed4), [`157ec8d`](https://github.com/better-auth/better-auth/commit/157ec8d8799ddda642f2fe40120fc364660a8864), [`c47b765`](https://github.com/better-auth/better-auth/commit/c47b76517d235d7cde07a1b4717f76b8f71a675f), [`2d5c63d`](https://github.com/better-auth/better-auth/commit/2d5c63d512164d4e18c5e67b79a9c7d19b27b669), [`baa08f4`](https://github.com/better-auth/better-auth/commit/baa08f4ee674f5cc39624063847c89f1bea73186), [`a9d8c12`](https://github.com/better-auth/better-auth/commit/a9d8c12d14b99a2df35ae2fba98ad4e4bc512ad5), [`9fc7498`](https://github.com/better-auth/better-auth/commit/9fc749867592536b6e472381581cee8f00f6b59b), [`9e36635`](https://github.com/better-auth/better-auth/commit/9e36635eb2fbf27d58c70d3361724335ba9a9951), [`be0e007`](https://github.com/better-auth/better-auth/commit/be0e007e20ea310aa533acf49edfae34cfc797a9), [`a2bae0c`](https://github.com/better-auth/better-auth/commit/a2bae0cad04ccc23c40555c77f86b0da1ba40ebc), [`1a1b7d5`](https://github.com/better-auth/better-auth/commit/1a1b7d56f51cb9ce6b06334b22fcbfa0d52be05a), [`0bb0dbf`](https://github.com/better-auth/better-auth/commit/0bb0dbf6f38ab53a0c1f2fb639acd7bd602e2a24), [`2220ee7`](https://github.com/better-auth/better-auth/commit/2220ee726934de3aa128d5b4114391be8e9570cc), [`5fe5bc2`](https://github.com/better-auth/better-auth/commit/5fe5bc21d1bf699655054192f4f833bcc33d0ba4), [`74a7369`](https://github.com/better-auth/better-auth/commit/74a7369179cc6ab9fc2a9f13a67b33e8c00aa9ac), [`e16b40a`](https://github.com/better-auth/better-auth/commit/e16b40aeadde4203c883f121e7e5f7a2ec04d6b2), [`c0444dc`](https://github.com/better-auth/better-auth/commit/c0444dc97928f46978c42083083d3b8642b89493)]:
  - better-auth@1.7.3
  - @better-auth/core@1.7.3
  - @better-auth/telemetry@1.7.3

## 1.7.2

### Patch Changes

- Updated dependencies [[`557e19b`](https://github.com/better-auth/better-auth/commit/557e19bfad0f2d2842903ddb1e768a0506aceaea), [`64da15b`](https://github.com/better-auth/better-auth/commit/64da15b0b1ca078d80f115ee0a5bd9ad4ca4d64e), [`d5d889b`](https://github.com/better-auth/better-auth/commit/d5d889bfd8708601d8f27526d35fb9568450b51e), [`b4ad5a1`](https://github.com/better-auth/better-auth/commit/b4ad5a110ca4f2e043c0f23a8e5f87e0b31c3fc6), [`c7a5c1a`](https://github.com/better-auth/better-auth/commit/c7a5c1a7ed65a5169e98bd347df91b16bb394692), [`78f0c39`](https://github.com/better-auth/better-auth/commit/78f0c3922c273de29bd0b77213fbc37cc3b5917e), [`ce8a3ab`](https://github.com/better-auth/better-auth/commit/ce8a3ab5442fdd388f3b1346b71292cf617c3146), [`a021eaf`](https://github.com/better-auth/better-auth/commit/a021eafaf235dd08c0835d91ee714aca24c4605e), [`c8dcfa5`](https://github.com/better-auth/better-auth/commit/c8dcfa57e11e22325dbb2a0cc1af6775f41b1315), [`fced1a5`](https://github.com/better-auth/better-auth/commit/fced1a5d360c14e6358f88dedc9014ff862873f1), [`f6891a2`](https://github.com/better-auth/better-auth/commit/f6891a2d2d4f7ead7e9b13e65316a0cbd88f3fe4), [`e1d4011`](https://github.com/better-auth/better-auth/commit/e1d40116e2b6a797372ac82b9feea39f57285632), [`649818a`](https://github.com/better-auth/better-auth/commit/649818a2969594e58147a2cc08157812ea0b75ef)]:
  - @better-auth/core@1.7.2
  - better-auth@1.7.2
  - @better-auth/telemetry@1.7.2

## 1.7.1

### Patch Changes

- [#10863](https://github.com/better-auth/better-auth/pull/10863) [`845bbd1`](https://github.com/better-auth/better-auth/commit/845bbd1de682ab87e03ce925f85087da81249a4e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `auth migrate` no longer attempts to add a required column with no default value to a table that already has rows. It stops with an error naming the column and the backfill to run first. Previously the generated statement failed on SQLite, Postgres, and SQL Server; on MySQL it filled the new column with an empty string for every existing row and reported success. If `auth migrate` already ran against a MySQL database on 1.7, run the check in the upgrade guide's account identity section.

  `getMigrations` throws the new `UnsafeMigrationError` (exported from `better-auth/db/migration`) for this refusal, so callers can distinguish it from other migration errors such as an index-definition conflict.

  `auth generate` still emits the statements for external migration tooling, with a comment banner naming any column that needs a manual backfill first.

  A required field whose database column is still nullable logs a warning instead of blocking the migration.

  A CLI command that fails now prints its error and exits with a non-zero code instead of an unhandled promise rejection.

- Updated dependencies [[`845bbd1`](https://github.com/better-auth/better-auth/commit/845bbd1de682ab87e03ce925f85087da81249a4e)]:
  - better-auth@1.7.1
  - @better-auth/core@1.7.1
  - @better-auth/telemetry@1.7.1

## 1.7.0

### Minor Changes

- [#9501](https://github.com/better-auth/better-auth/pull/9501) [`526aa32`](https://github.com/better-auth/better-auth/commit/526aa322efd648cc2d2583897ab3d24ba565fa6f) Thanks [@bytaesu](https://github.com/bytaesu)! - The CLI now auto-detects auth configs that export the same instance as both a named export and the default export (e.g. `export const auth = betterAuth(...); export default auth;`). Previously such configs failed when no explicit `--config` path was passed.

- [#10170](https://github.com/better-auth/better-auth/pull/10170) [`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The `auth` CLI now requires Node.js 22.12 or newer, following its upgrade to Commander 15. Update your Node.js runtime before upgrading the CLI.

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

- [#9547](https://github.com/better-auth/better-auth/pull/9547) [`15bb169`](https://github.com/better-auth/better-auth/commit/15bb1690b274b9f1e2a58c5db039bd240dc5e99b) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a `create-admin` CLI command for creating an initial admin user through the configured Better Auth instance.

### Patch Changes

- [#10770](https://github.com/better-auth/better-auth/pull/10770) [`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Export the generated `pgSchema` binding so drizzle-kit can emit `CREATE SCHEMA` for custom PostgreSQL namespaces.

- Updated dependencies [[`4e8e4c7`](https://github.com/better-auth/better-auth/commit/4e8e4c7fc5fb2723144cbf41c4a1bfa28de8d671), [`0cbaf81`](https://github.com/better-auth/better-auth/commit/0cbaf81bed9dec4c56880ee78a532262386e1ec5), [`b36c38f`](https://github.com/better-auth/better-auth/commit/b36c38f9842d3416689340552989449a32007819), [`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`6782647`](https://github.com/better-auth/better-auth/commit/6782647d7c2d248246f9ef3980e656725c29ce64), [`73541c1`](https://github.com/better-auth/better-auth/commit/73541c119041113b1909fe244ff4b8210618b5b5), [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1), [`bf39cbf`](https://github.com/better-auth/better-auth/commit/bf39cbf13f3b934f728cde72b1e7ebdc4c85f641), [`081d3c3`](https://github.com/better-auth/better-auth/commit/081d3c379c720926295067d878c421b5e8684c78), [`49b5cf6`](https://github.com/better-auth/better-auth/commit/49b5cf650e1264ecc4c917ca193ea05c3b58a3b9), [`e014029`](https://github.com/better-auth/better-auth/commit/e0140297a59ddb59cccbcb4ba46c513de8cb86a7), [`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`c7d2253`](https://github.com/better-auth/better-auth/commit/c7d22539ec4f7322d9625ae2953d397c3863d097), [`ec8a38c`](https://github.com/better-auth/better-auth/commit/ec8a38c08f5cfe2d922be0f8a49f2d0fa84de799), [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0), [`cf8eaac`](https://github.com/better-auth/better-auth/commit/cf8eaac26e11bcdb7309d537f1730b2559963861), [`523f95c`](https://github.com/better-auth/better-auth/commit/523f95c10db24b790bbd75fe85c86c34d3465267), [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9), [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545), [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b), [`fe4c820`](https://github.com/better-auth/better-auth/commit/fe4c8209479cc90a4c2e8692b2d84fde26926af2), [`e53582c`](https://github.com/better-auth/better-auth/commit/e53582ce55a0ddbca62f52efeb3459523816f222), [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59), [`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9), [`06daf70`](https://github.com/better-auth/better-auth/commit/06daf7011e548ef5a7d513c96e3a440331977a7d), [`6f2948e`](https://github.com/better-auth/better-auth/commit/6f2948e87bb5fa14bd2174a91f7143e1eced1b87), [`e0d2b9e`](https://github.com/better-auth/better-auth/commit/e0d2b9eb9b4a515e1b73be71e1e3681faaa9b55f), [`f68044d`](https://github.com/better-auth/better-auth/commit/f68044dcfbd9fb83763249ed9509cfacbcce47be), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`d2a79ba`](https://github.com/better-auth/better-auth/commit/d2a79bae79b88e2b28cb678f5eefd9759239b627), [`a83152e`](https://github.com/better-auth/better-auth/commit/a83152e2e884b1ac1724f95cea2056795d60e5cc), [`bb6c102`](https://github.com/better-auth/better-auth/commit/bb6c1021e8f6200e60ff852cbd95fb6841a0ec4b), [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734), [`954b664`](https://github.com/better-auth/better-auth/commit/954b664f4f251f8dd028451dab3ab43067dbf890), [`76a3342`](https://github.com/better-auth/better-auth/commit/76a33429fc2a3edcc85307bf81b9d92a95f9de6c), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656), [`652fa53`](https://github.com/better-auth/better-auth/commit/652fa53e4912837fe234651e7c7705fb35abe188), [`729c00d`](https://github.com/better-auth/better-auth/commit/729c00d74c94f558893da1e3a9ee86451d1b23da), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52), [`6fe9faa`](https://github.com/better-auth/better-auth/commit/6fe9faab65eb640dbe9bb762954a068586e8661c), [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a), [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c), [`973fdde`](https://github.com/better-auth/better-auth/commit/973fdde79d9746b15d5ac0427049e8a008a7705c), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f), [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a), [`ad35ead`](https://github.com/better-auth/better-auth/commit/ad35eadd130162565a1b93c27f3a66910dca0b0e), [`59c4c83`](https://github.com/better-auth/better-auth/commit/59c4c832fc4eed813e98b5b2c45a91cf2d4ad9e7), [`544f1c6`](https://github.com/better-auth/better-auth/commit/544f1c63c9826831d96a126fbe568d8a8a8fde68)]:
  - better-auth@1.7.0
  - @better-auth/core@1.7.0
  - @better-auth/telemetry@1.7.0

## 1.7.0-rc.6

### Patch Changes

- [#10770](https://github.com/better-auth/better-auth/pull/10770) [`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Export the generated `pgSchema` binding so drizzle-kit can emit `CREATE SCHEMA` for custom PostgreSQL namespaces.

- Updated dependencies [[`773de54`](https://github.com/better-auth/better-auth/commit/773de54b18c0e920a3542bdecaf8b42fffc0dc4b), [`2ad2928`](https://github.com/better-auth/better-auth/commit/2ad2928f967afa9f9858caecd01466ecb8686982)]:
  - better-auth@1.7.0-rc.6
  - @better-auth/core@1.7.0-rc.6
  - @better-auth/telemetry@1.7.0-rc.6

## 1.7.0-rc.5

### Patch Changes

- Updated dependencies [[`6782647`](https://github.com/better-auth/better-auth/commit/6782647d7c2d248246f9ef3980e656725c29ce64), [`081d3c3`](https://github.com/better-auth/better-auth/commit/081d3c379c720926295067d878c421b5e8684c78)]:
  - better-auth@1.7.0-rc.5
  - @better-auth/core@1.7.0-rc.5
  - @better-auth/telemetry@1.7.0-rc.5

## 1.7.0-rc.4

### Patch Changes

- Updated dependencies [[`90b5093`](https://github.com/better-auth/better-auth/commit/90b509344794b8064700371cbc04b985d0519839)]:
  - better-auth@1.7.0-rc.4
  - @better-auth/core@1.7.0-rc.4
  - @better-auth/telemetry@1.7.0-rc.4

## 1.7.0-rc.3

### Patch Changes

- Updated dependencies [[`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`49b5cf6`](https://github.com/better-auth/better-auth/commit/49b5cf650e1264ecc4c917ca193ea05c3b58a3b9), [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560), [`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b), [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59), [`f68044d`](https://github.com/better-auth/better-auth/commit/f68044dcfbd9fb83763249ed9509cfacbcce47be), [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a), [`59c4c83`](https://github.com/better-auth/better-auth/commit/59c4c832fc4eed813e98b5b2c45a91cf2d4ad9e7)]:
  - @better-auth/core@1.7.0-rc.3
  - better-auth@1.7.0-rc.3
  - @better-auth/telemetry@1.7.0-rc.3

## 1.7.0-rc.2

### Minor Changes

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

### Patch Changes

- Updated dependencies [[`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1), [`cf8eaac`](https://github.com/better-auth/better-auth/commit/cf8eaac26e11bcdb7309d537f1730b2559963861), [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9), [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545), [`bb6c102`](https://github.com/better-auth/better-auth/commit/bb6c1021e8f6200e60ff852cbd95fb6841a0ec4b), [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a), [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15), [`973fdde`](https://github.com/better-auth/better-auth/commit/973fdde79d9746b15d5ac0427049e8a008a7705c)]:
  - @better-auth/core@1.7.0-rc.2
  - better-auth@1.7.0-rc.2
  - @better-auth/telemetry@1.7.0-rc.2

## 1.7.0-rc.1

### Patch Changes

- Updated dependencies [[`fe4c820`](https://github.com/better-auth/better-auth/commit/fe4c8209479cc90a4c2e8692b2d84fde26926af2)]:
  - better-auth@1.7.0-rc.1
  - @better-auth/core@1.7.0-rc.1
  - @better-auth/telemetry@1.7.0-rc.1

## 1.7.0-rc.0

### Patch Changes

- Updated dependencies []:
  - better-auth@1.7.0-rc.0
  - @better-auth/core@1.7.0-rc.0
  - @better-auth/telemetry@1.7.0-rc.0

## 1.7.0-beta.10

### Minor Changes

- [#10170](https://github.com/better-auth/better-auth/pull/10170) [`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The `auth` CLI now requires Node.js 22.12 or newer, following its upgrade to Commander 15. Update your Node.js runtime before upgrading the CLI.

### Patch Changes

- Updated dependencies [[`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52)]:
  - better-auth@1.7.0-beta.10
  - @better-auth/core@1.7.0-beta.10
  - @better-auth/telemetry@1.7.0-beta.10

## 1.7.0-beta.9

### Patch Changes

- Updated dependencies []:
  - better-auth@1.7.0-beta.9
  - @better-auth/core@1.7.0-beta.9
  - @better-auth/telemetry@1.7.0-beta.9

## 1.7.0-beta.8

### Patch Changes

- Updated dependencies [[`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`06daf70`](https://github.com/better-auth/better-auth/commit/06daf7011e548ef5a7d513c96e3a440331977a7d), [`a83152e`](https://github.com/better-auth/better-auth/commit/a83152e2e884b1ac1724f95cea2056795d60e5cc), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c)]:
  - better-auth@1.7.0-beta.8
  - @better-auth/core@1.7.0-beta.8
  - @better-auth/telemetry@1.7.0-beta.8

## 1.7.0-beta.7

### Patch Changes

- Updated dependencies [[`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0)]:
  - better-auth@1.7.0-beta.7
  - @better-auth/core@1.7.0-beta.7
  - @better-auth/telemetry@1.7.0-beta.7

## 1.7.0-beta.6

### Patch Changes

- Updated dependencies [[`b36c38f`](https://github.com/better-auth/better-auth/commit/b36c38f9842d3416689340552989449a32007819), [`73541c1`](https://github.com/better-auth/better-auth/commit/73541c119041113b1909fe244ff4b8210618b5b5), [`bf39cbf`](https://github.com/better-auth/better-auth/commit/bf39cbf13f3b934f728cde72b1e7ebdc4c85f641), [`e53582c`](https://github.com/better-auth/better-auth/commit/e53582ce55a0ddbca62f52efeb3459523816f222), [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9), [`d2a79ba`](https://github.com/better-auth/better-auth/commit/d2a79bae79b88e2b28cb678f5eefd9759239b627), [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734), [`652fa53`](https://github.com/better-auth/better-auth/commit/652fa53e4912837fe234651e7c7705fb35abe188), [`6fe9faa`](https://github.com/better-auth/better-auth/commit/6fe9faab65eb640dbe9bb762954a068586e8661c), [`ad35ead`](https://github.com/better-auth/better-auth/commit/ad35eadd130162565a1b93c27f3a66910dca0b0e)]:
  - better-auth@1.7.0-beta.6
  - @better-auth/core@1.7.0-beta.6
  - @better-auth/telemetry@1.7.0-beta.6

## 1.7.0-beta.5

### Patch Changes

- Updated dependencies [[`0cbaf81`](https://github.com/better-auth/better-auth/commit/0cbaf81bed9dec4c56880ee78a532262386e1ec5), [`e014029`](https://github.com/better-auth/better-auth/commit/e0140297a59ddb59cccbcb4ba46c513de8cb86a7), [`ec8a38c`](https://github.com/better-auth/better-auth/commit/ec8a38c08f5cfe2d922be0f8a49f2d0fa84de799), [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`e0d2b9e`](https://github.com/better-auth/better-auth/commit/e0d2b9eb9b4a515e1b73be71e1e3681faaa9b55f), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`76a3342`](https://github.com/better-auth/better-auth/commit/76a33429fc2a3edcc85307bf81b9d92a95f9de6c), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f)]:
  - better-auth@1.7.0-beta.5
  - @better-auth/core@1.7.0-beta.5
  - @better-auth/telemetry@1.7.0-beta.5

## 1.7.0-beta.4

### Minor Changes

- [#9547](https://github.com/better-auth/better-auth/pull/9547) [`15bb169`](https://github.com/better-auth/better-auth/commit/15bb1690b274b9f1e2a58c5db039bd240dc5e99b) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a `create-admin` CLI command for creating an initial admin user through the configured Better Auth instance.

## 1.6.30

### Patch Changes

- Updated dependencies [[`07c1718`](https://github.com/better-auth/better-auth/commit/07c17189f58502bf038e5f22766f8a99df60ac99)]:
  - @better-auth/core@1.6.30
  - better-auth@1.6.30
  - @better-auth/telemetry@1.6.30

## 1.6.29

### Patch Changes

- Updated dependencies [[`e6e1b4e`](https://github.com/better-auth/better-auth/commit/e6e1b4e8146a84d2a2c5fe2c497c81d03dfc2ad3)]:
  - better-auth@1.6.29
  - @better-auth/core@1.6.29
  - @better-auth/telemetry@1.6.29

## 1.6.28

### Patch Changes

- Updated dependencies [[`773de54`](https://github.com/better-auth/better-auth/commit/773de54b18c0e920a3542bdecaf8b42fffc0dc4b), [`2ad2928`](https://github.com/better-auth/better-auth/commit/2ad2928f967afa9f9858caecd01466ecb8686982)]:
  - better-auth@1.6.28
  - @better-auth/core@1.6.28
  - @better-auth/telemetry@1.6.28

## 1.6.27

### Patch Changes

- [#10743](https://github.com/better-auth/better-auth/pull/10743) [`b8077b7`](https://github.com/better-auth/better-auth/commit/b8077b74ef9a80a7757220b72834349bd8de05c0) Thanks [@bytaesu](https://github.com/bytaesu)! - The upgrade command now targets the running CLI version, including prereleases, instead of the npm `latest` tag.

- Updated dependencies [[`2ae491e`](https://github.com/better-auth/better-auth/commit/2ae491eac3ece50839a0eb2d4f868c4deedac67b), [`90b5093`](https://github.com/better-auth/better-auth/commit/90b509344794b8064700371cbc04b985d0519839)]:
  - @better-auth/core@1.6.27
  - better-auth@1.6.27
  - @better-auth/telemetry@1.6.27

## 1.6.26

### Patch Changes

- Updated dependencies [[`9ede805`](https://github.com/better-auth/better-auth/commit/9ede8059b56e1415c1e8cfdd93ff72691b848bbf), [`5a811f1`](https://github.com/better-auth/better-auth/commit/5a811f1b4314b8bcf6f21c0b72de5cb67d552d97), [`d8327f1`](https://github.com/better-auth/better-auth/commit/d8327f1fea92243b6fea1b0ab183e2a989792c0c), [`e2c73fb`](https://github.com/better-auth/better-auth/commit/e2c73fbec87f5e19f6a2b5ac371bc5bba9bd49ff), [`af50c45`](https://github.com/better-auth/better-auth/commit/af50c45553a62cfb6cdcdede86828731ca00c22c), [`701cd43`](https://github.com/better-auth/better-auth/commit/701cd43babac52784d855291a6adc0cf3fba7970), [`a30e274`](https://github.com/better-auth/better-auth/commit/a30e274b5daed6057086d76b91d17abfa02196d7), [`e7b0eba`](https://github.com/better-auth/better-auth/commit/e7b0eba327e050f50764802e21484c6cabb56600), [`2b4a14f`](https://github.com/better-auth/better-auth/commit/2b4a14f180ed2eeb9692d6933064b001f66ec52c), [`7552a3b`](https://github.com/better-auth/better-auth/commit/7552a3b563fe1ae922fb65db12d005c38a12614d), [`ea38fca`](https://github.com/better-auth/better-auth/commit/ea38fcac7435137604e9b3ba2fe149a1848d0eeb), [`a03e4c1`](https://github.com/better-auth/better-auth/commit/a03e4c18677e2dc01a9b47b2a8017b92dbf9ece7)]:
  - better-auth@1.6.26
  - @better-auth/core@1.6.26
  - @better-auth/telemetry@1.6.26

## 1.6.25

### Patch Changes

- Updated dependencies [[`5124c34`](https://github.com/better-auth/better-auth/commit/5124c3487903e96223bb3f54347724bb0204bb95), [`0ffd1fb`](https://github.com/better-auth/better-auth/commit/0ffd1fb28d44a8266d62791cd4c97e263444d03b), [`7439359`](https://github.com/better-auth/better-auth/commit/743935991f9991e8243d6c3d14773b9cfca462e8)]:
  - better-auth@1.6.25
  - @better-auth/core@1.6.25
  - @better-auth/telemetry@1.6.25

## 1.6.24

### Patch Changes

- [#10302](https://github.com/better-auth/better-auth/pull/10302) [`0f2cc1b`](https://github.com/better-auth/better-auth/commit/0f2cc1b33b77850948dac4d889e5f46bba41e8d5) Thanks [@momomuchu](https://github.com/momomuchu)! - Recover when `auth generate`'s config imports the not-yet-generated `--output` file (e.g. Convex first-run `import schema from "./schema"`), by stubbing a temporary placeholder and retrying config load.

- [#10221](https://github.com/better-auth/better-auth/pull/10221) [`6f3ba45`](https://github.com/better-auth/better-auth/commit/6f3ba45639579da152b69e8e5342e02f28288670) Thanks [@paoloricciuti](https://github.com/paoloricciuti)! - fix: stub SvelteKit's explicit-environment-variables modules

- [#10352](https://github.com/better-auth/better-auth/pull/10352) [`097eecd`](https://github.com/better-auth/better-auth/commit/097eecdd16b82c9730ad145e7823be499a76e2fe) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Disambiguate Drizzle relations with matching `relationName` values when a table has multiple foreign keys to the same model.

- [#10333](https://github.com/better-auth/better-auth/pull/10333) [`99dbdd7`](https://github.com/better-auth/better-auth/commit/99dbdd7ea98740d11689394220a718dfb9579276) Thanks [@c-nicol](https://github.com/c-nicol)! - Fixes Drizzle schema generation for fields that are both unique: true and index: true.

- Updated dependencies [[`03dc5a0`](https://github.com/better-auth/better-auth/commit/03dc5a046f536994950800ea557b8e2e2e0cdfdd), [`7508940`](https://github.com/better-auth/better-auth/commit/750894037639c4158472cc1d4994b0e07bf1f59a), [`bae7198`](https://github.com/better-auth/better-auth/commit/bae71988ab79aeb4f19f245ceabac9eca8706a50), [`ef4d273`](https://github.com/better-auth/better-auth/commit/ef4d27360cec8a0bc11a94e135ea4a3dd32b1969), [`6758231`](https://github.com/better-auth/better-auth/commit/6758231905d2e86a7b3f058dd05c17ba739aa80f), [`99dbdd7`](https://github.com/better-auth/better-auth/commit/99dbdd7ea98740d11689394220a718dfb9579276), [`086ca91`](https://github.com/better-auth/better-auth/commit/086ca91f51dd8158aff6cbf54c4f9c7ce220914d), [`8f2dedd`](https://github.com/better-auth/better-auth/commit/8f2dedd89301da9fb52c1a64df6a9683f9be55fd), [`4e685ee`](https://github.com/better-auth/better-auth/commit/4e685eef420b5576913b9803b58c7e7ee7342203), [`3bf0e49`](https://github.com/better-auth/better-auth/commit/3bf0e4981e025ba9af684013a27b0102a04f7c56), [`f59a0ee`](https://github.com/better-auth/better-auth/commit/f59a0ee7895a024ddd4c5c387344173888e17be4), [`54fab08`](https://github.com/better-auth/better-auth/commit/54fab084469a27257e66a0814523ebac7145ef5d), [`0f2cc1b`](https://github.com/better-auth/better-auth/commit/0f2cc1b33b77850948dac4d889e5f46bba41e8d5), [`ae78109`](https://github.com/better-auth/better-auth/commit/ae781091186f321b4e4ec9e84f64b6e4d5ea1043), [`46d2bf0`](https://github.com/better-auth/better-auth/commit/46d2bf02c98902da7b344753372d48cfe0e5ebb3), [`29a373e`](https://github.com/better-auth/better-auth/commit/29a373eaf1778820061a9380c29831c2de2ce704), [`f6d18fa`](https://github.com/better-auth/better-auth/commit/f6d18fa8f79b9323e10b50f72e2b1a088844e4bb), [`f23ce50`](https://github.com/better-auth/better-auth/commit/f23ce5012ea47fac1a69b1dad203dfdef3830fd0), [`c4d1dda`](https://github.com/better-auth/better-auth/commit/c4d1ddaa952eab7edfec942fab223f35798518ab)]:
  - better-auth@1.6.24
  - @better-auth/core@1.6.24
  - @better-auth/telemetry@1.6.24

## 1.6.23

### Patch Changes

- [#10259](https://github.com/better-auth/better-auth/pull/10259) [`3fedfcb`](https://github.com/better-auth/better-auth/commit/3fedfcb01d0f2a3e653a98a0f7f7891949361b7a) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `better-auth generate` emitting an invalid Drizzle schema when a field's string default value contains a quote or backslash.

- Updated dependencies [[`8581f97`](https://github.com/better-auth/better-auth/commit/8581f97ea0000e03edd6aa7911efabf694a9ff95)]:
  - better-auth@1.6.23
  - @better-auth/core@1.6.23
  - @better-auth/telemetry@1.6.23

## 1.6.22

### Patch Changes

- Updated dependencies [[`c06a56d`](https://github.com/better-auth/better-auth/commit/c06a56d83a40bbaeac12d3a8b8b67e59f92a9110), [`8bd43d9`](https://github.com/better-auth/better-auth/commit/8bd43d9d8312fd9ddbfb8fb5c827cf0a0e55132d), [`3a035e9`](https://github.com/better-auth/better-auth/commit/3a035e968e27bfdee1e53ad857e5569090d9f2d1)]:
  - better-auth@1.6.22
  - @better-auth/core@1.6.22
  - @better-auth/telemetry@1.6.22

## 1.6.21

### Patch Changes

- [#10198](https://github.com/better-auth/better-auth/pull/10198) [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de) Thanks [@rachit367](https://github.com/rachit367)! - Honor `disableMigration` on plugin schema tables. Tables flagged with `disableMigration: true` are now skipped by `better-auth generate` (Drizzle and Prisma output) and by the runtime migrator, instead of being emitted and created anyway. The flag was previously dropped while assembling the table list, so it had no effect.

- Updated dependencies [[`e0762a1`](https://github.com/better-auth/better-auth/commit/e0762a127ce351a96614e60866b3455e6eddffa1), [`882cf9e`](https://github.com/better-auth/better-auth/commit/882cf9e592d1d305b5b78cadbb10aaeee7acd6dc), [`f52e1ab`](https://github.com/better-auth/better-auth/commit/f52e1ab50b60d289b64d6b06f1bff5a4358cdfd0), [`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a), [`b5bec19`](https://github.com/better-auth/better-auth/commit/b5bec193a56cec2f7b71c84d71dacb632f0b96a0), [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86), [`239bcc8`](https://github.com/better-auth/better-auth/commit/239bcc836cf39c4fb409a15333be45134f9e9e65), [`1bc370a`](https://github.com/better-auth/better-auth/commit/1bc370aef5c249e82127cb9d35972101087ecde6), [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de), [`461ca6f`](https://github.com/better-auth/better-auth/commit/461ca6fd2453a2e145fa18a1df543e435e884701), [`88409b0`](https://github.com/better-auth/better-auth/commit/88409b0078c2bfddcc6503031fff333bfa045cd2), [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055), [`b046f9e`](https://github.com/better-auth/better-auth/commit/b046f9ec112b2cf547efea8dc870a4895602c53b), [`ae647b4`](https://github.com/better-auth/better-auth/commit/ae647b4abe5a4d606c326f1ce0ffa2500b5424d1)]:
  - better-auth@1.6.21
  - @better-auth/core@1.6.21
  - @better-auth/telemetry@1.6.21

## 1.6.20

### Patch Changes

- Updated dependencies [[`21448b1`](https://github.com/better-auth/better-auth/commit/21448b1b77681e71e80ae0728d8658c936c18eb8), [`8ecf238`](https://github.com/better-auth/better-auth/commit/8ecf23817f5e501bdd8ab63ad5fdf2554ff1dff5), [`930f534`](https://github.com/better-auth/better-auth/commit/930f5341d956bf3075f43758392a5c7f50947104)]:
  - better-auth@1.6.20
  - @better-auth/core@1.6.20
  - @better-auth/telemetry@1.6.20

## 1.6.19

### Patch Changes

- [#9564](https://github.com/better-auth/better-auth/pull/9564) [`cfbb9a0`](https://github.com/better-auth/better-auth/commit/cfbb9a05243da942d4c5f9fae80077bbccd17f5c) Thanks [@brone1323](https://github.com/brone1323)! - fix(cli): handle directory path passed to --output in generate command

- [#10048](https://github.com/better-auth/better-auth/pull/10048) [`d6aec12`](https://github.com/better-auth/better-auth/commit/d6aec123d8cf9f50e357e67c2916010f9f09b561) Thanks [@tsushanth](https://github.com/tsushanth)! - fix(cli): serialize array additionalField defaultValue in drizzle generator

- Updated dependencies [[`de4aa52`](https://github.com/better-auth/better-auth/commit/de4aa52e991f0a56786300af3e0d9ac8331f1996), [`b4b0266`](https://github.com/better-auth/better-auth/commit/b4b02660c760fe4c8889d1311a3dbf3165f88d0b), [`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63), [`581f827`](https://github.com/better-auth/better-auth/commit/581f8271fb911cea2ce74810e086709909457cd3), [`8407885`](https://github.com/better-auth/better-auth/commit/840788502a13d6fa4aa4540b930ddb4a99dc1ed6), [`c1a8a64`](https://github.com/better-auth/better-auth/commit/c1a8a64c146fab20c7ad0076ffdf12eff9adc17a), [`635f190`](https://github.com/better-auth/better-auth/commit/635f1908702d0c63cf66b4e5f054e9d527a3c8f7), [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246), [`c2f718f`](https://github.com/better-auth/better-auth/commit/c2f718fcdeec0c1767bb8acd5fefdd3810863b0a), [`7d18175`](https://github.com/better-auth/better-auth/commit/7d18175637a0b95a501fde0cf3db080879367a9d)]:
  - better-auth@1.6.19
  - @better-auth/core@1.6.19
  - @better-auth/telemetry@1.6.19

## 1.6.18

### Patch Changes

- Updated dependencies [[`9ef7240`](https://github.com/better-auth/better-auth/commit/9ef7240fec4a9d8469dd5ed24249949d3400e732), [`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c)]:
  - better-auth@1.6.18
  - @better-auth/core@1.6.18
  - @better-auth/telemetry@1.6.18

## 1.6.17

### Patch Changes

- [#9834](https://github.com/better-auth/better-auth/pull/9834) [`6987c62`](https://github.com/better-auth/better-auth/commit/6987c628f16b7c4bd855d73b16304b04a1fe766d) Thanks [@bytaesu](https://github.com/bytaesu)! - Resolve framework virtual-module imports when loading the auth config so the
  CLI no longer crashes on them: SvelteKit (`$app/*`, `$env/*`,
  `$service-worker`), Vite asset and query imports (`?raw`, `?url`, `?inline`,
  `?worker`, `.css`, `.svg`, and other known asset extensions), and Cloudflare
  Workers (`cloudflare:workers`). tsconfig `paths` aliases (including SvelteKit's
  `$lib` and any `kit.alias`) continue to resolve through the project's tsconfig.

- [#9729](https://github.com/better-auth/better-auth/pull/9729) [`108aadd`](https://github.com/better-auth/better-auth/commit/108aadd25171ffd20ee3a79a2650243a796067aa) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Prisma schema generation now updates existing numeric fields when `bigint` changes, so regenerating after switching between `bigint: true` and `bigint: false` emits the correct `BigInt` or `Int` type.

- Updated dependencies [[`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`3e99e6c`](https://github.com/better-auth/better-auth/commit/3e99e6c77ef788377a3ddb7abe790c7dc3df1493), [`96c78c3`](https://github.com/better-auth/better-auth/commit/96c78c3e983ab3a2d914780fcc5d66d90537f9ac), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`ed7b6c9`](https://github.com/better-auth/better-auth/commit/ed7b6c9ac0fa2bb7f246f552b41046302ef8138c), [`e0a768c`](https://github.com/better-auth/better-auth/commit/e0a768c973f9d9ccd4aee959efcbe1fbcc2e608d), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`d9c526b`](https://github.com/better-auth/better-auth/commit/d9c526b2a57afe9e01ff25da400f1d634b4c1ac7), [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`8960f5f`](https://github.com/better-auth/better-auth/commit/8960f5f3bd2f0dccbfb768d69737d8a24d793a9e), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`5c289b5`](https://github.com/better-auth/better-auth/commit/5c289b52bc166be3a36ec3c112b04195dc7621d8), [`1dbf5bb`](https://github.com/better-auth/better-auth/commit/1dbf5bb59de5d628f0d07d5e846eba8287b831d7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`59e0ccb`](https://github.com/better-auth/better-auth/commit/59e0ccbedc6c336b1e77f71c62484d654fd2fca3), [`b803c61`](https://github.com/better-auth/better-auth/commit/b803c61fdcfc64be4e26bf6fa10953621f0070cc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7)]:
  - better-auth@1.6.17
  - @better-auth/core@1.6.17
  - @better-auth/telemetry@1.6.17

## 1.6.16

### Patch Changes

- Updated dependencies [[`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`87e7aa5`](https://github.com/better-auth/better-auth/commit/87e7aa5e0fd8f19b326beb5bec409a9ed1f245ca), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`893cf6c`](https://github.com/better-auth/better-auth/commit/893cf6cb3f1f2669b39f6ac8d3d49cf830e5732e), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`5e49c56`](https://github.com/better-auth/better-auth/commit/5e49c56a9e12a9b6b3fd1202bbc7a2fc97aeeafd), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15)]:
  - better-auth@1.6.16
  - @better-auth/core@1.6.16
  - @better-auth/telemetry@1.6.16

## 1.6.15

### Patch Changes

- Updated dependencies [[`1012b69`](https://github.com/better-auth/better-auth/commit/1012b690466ccd7078441dbfb406eef166fca805), [`ad60333`](https://github.com/better-auth/better-auth/commit/ad60333d1517142d688c61b6ccee14b4c30864ae), [`0933c05`](https://github.com/better-auth/better-auth/commit/0933c050ff8735466a273347c9aab0fdd8cd38ff), [`b0ddfd3`](https://github.com/better-auth/better-auth/commit/b0ddfd3433cafac312ee99ec5fb7dbb9a240da35)]:
  - better-auth@1.6.15
  - @better-auth/core@1.6.15
  - @better-auth/telemetry@1.6.15

## 1.6.14

### Patch Changes

- Updated dependencies [[`2d9781a`](https://github.com/better-auth/better-auth/commit/2d9781a83ddc7b51ecffbd7d24c28e4b917e2323), [`5a2d642`](https://github.com/better-auth/better-auth/commit/5a2d642bc7d940f4242df9b304818a8653ea2a10), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f), [`9d3450a`](https://github.com/better-auth/better-auth/commit/9d3450ae23e8387d24adfb7bb1cb24cc6965b6e3)]:
  - better-auth@1.6.14
  - @better-auth/core@1.6.14
  - @better-auth/telemetry@1.6.14

## 1.6.13

### Patch Changes

- Updated dependencies [[`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - better-auth@1.7.0-beta.4
  - @better-auth/core@1.7.0-beta.4
  - @better-auth/telemetry@1.7.0-beta.4

## 1.7.0-beta.3

### Minor Changes

- [#9501](https://github.com/better-auth/better-auth/pull/9501) [`526aa32`](https://github.com/better-auth/better-auth/commit/526aa322efd648cc2d2583897ab3d24ba565fa6f) Thanks [@bytaesu](https://github.com/bytaesu)! - The CLI now auto-detects auth configs that export the same instance as both a named export and the default export (e.g. `export const auth = betterAuth(...); export default auth;`). Previously such configs failed when no explicit `--config` path was passed.

### Patch Changes

- Updated dependencies [[`4e8e4c7`](https://github.com/better-auth/better-auth/commit/4e8e4c7fc5fb2723144cbf41c4a1bfa28de8d671), [`523f95c`](https://github.com/better-auth/better-auth/commit/523f95c10db24b790bbd75fe85c86c34d3465267), [`729c00d`](https://github.com/better-auth/better-auth/commit/729c00d74c94f558893da1e3a9ee86451d1b23da)]:
  - better-auth@1.7.0-beta.3
  - @better-auth/core@1.7.0-beta.3
  - @better-auth/telemetry@1.7.0-beta.3

## 1.7.0-beta.2

### Patch Changes

- Updated dependencies [[`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4), [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09), [`954b664`](https://github.com/better-auth/better-auth/commit/954b664f4f251f8dd028451dab3ab43067dbf890), [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - better-auth@1.7.0-beta.2
  - @better-auth/core@1.7.0-beta.2
  - @better-auth/telemetry@1.7.0-beta.2

## 1.7.0-beta.1

### Patch Changes

- Updated dependencies [[`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45), [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f), [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f), [`c7d2253`](https://github.com/better-auth/better-auth/commit/c7d22539ec4f7322d9625ae2953d397c3863d097), [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7), [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af), [`6f2948e`](https://github.com/better-auth/better-auth/commit/6f2948e87bb5fa14bd2174a91f7143e1eced1b87)]:
  - better-auth@1.7.0-beta.1
  - @better-auth/core@1.7.0-beta.1
  - @better-auth/telemetry@1.7.0-beta.1

## 1.7.0-beta.0

## 1.6.10

### Patch Changes

- [#9455](https://github.com/better-auth/better-auth/pull/9455) [`e44427b`](https://github.com/better-auth/better-auth/commit/e44427b37331c6bcf29d553ed2f135a512bcd750) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Fix `auth init` to generate working MySQL and PostgreSQL Kysely database configs by passing the database driver directly.

- Updated dependencies [[`1e0f26d`](https://github.com/better-auth/better-auth/commit/1e0f26d4c83608d14a533f33458ade0f8504fd16), [`8c1e917`](https://github.com/better-auth/better-auth/commit/8c1e91757d91d103c332e90201c39ce5892c37e8), [`b2d655c`](https://github.com/better-auth/better-auth/commit/b2d655c77c7c627ada17456d1de106fdce6fa18e), [`09f1327`](https://github.com/better-auth/better-auth/commit/09f1327acb9c6bbfeb272dc62c7013172cf33153), [`906b7b3`](https://github.com/better-auth/better-auth/commit/906b7b34a710d49798e166395da2bcd2be13ef46), [`e9c978e`](https://github.com/better-auth/better-auth/commit/e9c978e2af9e61d35f50fd040305cbb8fdda32ba), [`e71aad3`](https://github.com/better-auth/better-auth/commit/e71aad3b6d67502cfb770fa8890f3ab58c537114), [`80a655d`](https://github.com/better-auth/better-auth/commit/80a655d271dcae5f785a70f13be60f80fb828cf1), [`15ff28a`](https://github.com/better-auth/better-auth/commit/15ff28a957a18df8ecd2aa08d66b94c91ae9a6a4), [`88a7c67`](https://github.com/better-auth/better-auth/commit/88a7c678f4db3f7da580d53071b2595b92354a45), [`9a7b51d`](https://github.com/better-auth/better-auth/commit/9a7b51d0d3dfbc6b2697fe5f9edd0bb480bdf89b), [`1b25902`](https://github.com/better-auth/better-auth/commit/1b259024dcd1bbbc08559ee057f22c01929a72a7), [`cf59136`](https://github.com/better-auth/better-auth/commit/cf591360e72a8d01741618cd61cdeea84cf8398a), [`a597ee0`](https://github.com/better-auth/better-auth/commit/a597ee01ed4e6d85aba5ee9f15100acc578390d9), [`fc02ced`](https://github.com/better-auth/better-auth/commit/fc02cedb708e2b5987a177539a903cc35155a426), [`9f1ef1f`](https://github.com/better-auth/better-auth/commit/9f1ef1f7e5500e0b3dbe2a18e25e3519847cd7a9), [`36ef808`](https://github.com/better-auth/better-auth/commit/36ef808c6cedec6eeb9a3a4e6790e0ab46d96ff3), [`c1336c5`](https://github.com/better-auth/better-auth/commit/c1336c563d45f93ca3fd4da4e6c767fc267d86d0), [`3a9a2c3`](https://github.com/better-auth/better-auth/commit/3a9a2c37eeab1d0c98845a47642d4dc27fe54ceb), [`fde0432`](https://github.com/better-auth/better-auth/commit/fde043207ef3d5a5e1f74aa5ddabf77d523d52d4), [`2220a6d`](https://github.com/better-auth/better-auth/commit/2220a6d6c25ebd24c8568131636389dc0c12f82b)]:
  - better-auth@1.6.10
  - @better-auth/core@1.6.10
  - @better-auth/telemetry@1.6.10

## 1.6.9

### Patch Changes

- Updated dependencies [[`815ecf6`](https://github.com/better-auth/better-auth/commit/815ecf62b6f6c5bf656ab55da393ce63d7eed0a6)]:
  - @better-auth/core@1.6.9
  - better-auth@1.6.9
  - @better-auth/telemetry@1.6.9

## 1.6.8

### Patch Changes

- Updated dependencies [[`856ab24`](https://github.com/better-auth/better-auth/commit/856ab2426c0dce7377ee1ca26dbb7d9e52fb6429), [`9aa8e63`](https://github.com/better-auth/better-auth/commit/9aa8e63de84549634216e13e407cf6d8aa61acc3)]:
  - better-auth@1.6.8
  - @better-auth/core@1.6.8
  - @better-auth/telemetry@1.6.8

## 1.6.7

### Patch Changes

- Updated dependencies [[`307196a`](https://github.com/better-auth/better-auth/commit/307196a405e067f4a863de2ed68528e8d4bdc162), [`4a180f0`](https://github.com/better-auth/better-auth/commit/4a180f0b0c084c59e7b006058d3fdbd8542face5), [`4f373ee`](https://github.com/better-auth/better-auth/commit/4f373eed8a42e02460dbd2ee9973b9493cea04eb), [`e1b1cfc`](https://github.com/better-auth/better-auth/commit/e1b1cfc7a262c8bf0c383a7b2b1d140472d33e56), [`d053a45`](https://github.com/better-auth/better-auth/commit/d053a4583e0db9132e52a100ae33e13d040a6bae)]:
  - better-auth@1.6.7
  - @better-auth/core@1.6.7
  - @better-auth/telemetry@1.6.7

## 1.6.6

### Patch Changes

- Updated dependencies [[`b5742f9`](https://github.com/better-auth/better-auth/commit/b5742f9d08d7c6ae0848279b79c8bcc0a09082d7), [`4debfb6`](https://github.com/better-auth/better-auth/commit/4debfb600ff448f3e63ed242a2fb5a2c41654be1), [`9ea7eb1`](https://github.com/better-auth/better-auth/commit/9ea7eb1eab28d50d40836ab4e2cbe5a81c4da1aa), [`a844c7d`](https://github.com/better-auth/better-auth/commit/a844c7dd087715678787cb10bf9670fad46e535b), [`ab4c10f`](https://github.com/better-auth/better-auth/commit/ab4c10fbc09defcd851d614acecc111cc114b543), [`a61083e`](https://github.com/better-auth/better-auth/commit/a61083e023163d0a14d9e886ce556ba459677428), [`e64ff72`](https://github.com/better-auth/better-auth/commit/e64ff720fb8514cb78aedd1660223d8b948284da)]:
  - @better-auth/core@1.6.6
  - better-auth@1.6.6
  - @better-auth/telemetry@1.6.6

## 1.6.5

### Patch Changes

- Updated dependencies [[`938dd80`](https://github.com/better-auth/better-auth/commit/938dd80e2debfab7f7ef480792a5e63876e779d9), [`0538627`](https://github.com/better-auth/better-auth/commit/05386271ca143d07416297611d3b31e6c20e2f2a)]:
  - better-auth@1.6.5
  - @better-auth/core@1.6.5
  - @better-auth/telemetry@1.6.5

## 1.6.4

### Patch Changes

- Updated dependencies [[`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4), [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09), [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - better-auth@1.6.4
  - @better-auth/core@1.6.4
  - @better-auth/telemetry@1.6.4

## 1.6.3

### Patch Changes

- [#9032](https://github.com/better-auth/better-auth/pull/9032) [`4673c6d`](https://github.com/better-auth/better-auth/commit/4673c6d83ce0710e8875e81539b376ee408e28b3) Thanks [@bytaesu](https://github.com/bytaesu)! - fix tsconfig path alias resolution for extended configs and mid-path wildcards

- Updated dependencies [[`6ce30cf`](https://github.com/better-auth/better-auth/commit/6ce30cf13853619b9022e93bd6ecb956bc32482d), [`f6428d0`](https://github.com/better-auth/better-auth/commit/f6428d02fcabc2e628f39b0e402f1a6eb0602649), [`c5066fe`](https://github.com/better-auth/better-auth/commit/c5066fe5d68babf2376cfc63d813de5542eca463), [`5f84335`](https://github.com/better-auth/better-auth/commit/5f84335815d75410320bdfa665a6712d3416b04f), [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656), [`544f1c6`](https://github.com/better-auth/better-auth/commit/544f1c63c9826831d96a126fbe568d8a8a8fde68)]:
  - better-auth@1.7.0-beta.0
  - @better-auth/core@1.7.0-beta.0
  - @better-auth/telemetry@1.7.0-beta.0
- Updated dependencies [[`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45), [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f), [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f), [`6ce30cf`](https://github.com/better-auth/better-auth/commit/6ce30cf13853619b9022e93bd6ecb956bc32482d), [`f6428d0`](https://github.com/better-auth/better-auth/commit/f6428d02fcabc2e628f39b0e402f1a6eb0602649), [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7), [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af), [`c5066fe`](https://github.com/better-auth/better-auth/commit/c5066fe5d68babf2376cfc63d813de5542eca463), [`5f84335`](https://github.com/better-auth/better-auth/commit/5f84335815d75410320bdfa665a6712d3416b04f)]:
  - better-auth@1.6.3
  - @better-auth/core@1.6.3
  - @better-auth/telemetry@1.6.3

## 1.6.2

### Patch Changes

- Updated dependencies [[`9deb793`](https://github.com/better-auth/better-auth/commit/9deb7936aba7931f2db4b460141f476508f11bfd), [`2cbcb9b`](https://github.com/better-auth/better-auth/commit/2cbcb9baacdd8e6fa1ed605e9b788f8922f0a8c2), [`b20fa42`](https://github.com/better-auth/better-auth/commit/b20fa424c379396f0b86f94fbac1604e4a17fe19), [`608d8c3`](https://github.com/better-auth/better-auth/commit/608d8c3082c2d6e52c6ca6a8f38348619869b1ae), [`8409843`](https://github.com/better-auth/better-auth/commit/84098432ad8432fe33b3134d933e574259f3430a), [`e78a7b1`](https://github.com/better-auth/better-auth/commit/e78a7b120d56b7320cc8d818270e20057963a7b2)]:
  - better-auth@1.6.2
  - @better-auth/core@1.6.2
  - @better-auth/telemetry@1.6.2

## 1.6.1

### Patch Changes

- Updated dependencies [[`2e537df`](https://github.com/better-auth/better-auth/commit/2e537df5f7f2a4263f52cce74d7a64a0a947792b), [`f61ad1c`](https://github.com/better-auth/better-auth/commit/f61ad1cab7360e4460e6450904e97498298a79d5), [`7495830`](https://github.com/better-auth/better-auth/commit/749583065958e8a310badaa5ea3acc8382dc0ca2)]:
  - better-auth@1.6.1
  - @better-auth/core@1.6.1
  - @better-auth/telemetry@1.6.1

## 1.6.0

### Minor Changes

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Migrate MCP server URL to mcp.better-auth.com

### Patch Changes

- Updated dependencies [[`dd537cb`](https://github.com/better-auth/better-auth/commit/dd537cbdeb618abe9e274129f1670d0c03e89ae5), [`bd9bd58`](https://github.com/better-auth/better-auth/commit/bd9bd58f8768b2512f211c98c227148769d533c5), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`469eee6`](https://github.com/better-auth/better-auth/commit/469eee6d846b32a43f36b418868e6a4c916382dc), [`560230f`](https://github.com/better-auth/better-auth/commit/560230f751dfc5d6efc8f7f3f12e5970c9ba09ea)]:
  - better-auth@1.6.0
  - @better-auth/core@1.6.0
  - @better-auth/telemetry@1.6.0

## 1.6.0-beta.0

### Minor Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Migrate MCP server URL to mcp.better-auth.com

### Patch Changes

- Updated dependencies [[`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b)]:
  - better-auth@1.6.0-beta.0
  - @better-auth/core@1.6.0-beta.0
  - @better-auth/telemetry@1.6.0-beta.0
