# @entro314labs/entro-auth-agent-cli

## 2.2.0

### Patch Changes

- Updated dependencies [00a7326]
  - @entro-auth/agent@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/agent@2.1.0

## 2.0.0

### Patch Changes

- @entro-auth/agent@2.0.0

## 1.10.5

### Patch Changes

- @entro-auth/agent@1.10.5

## 1.10.4

### Patch Changes

- @entro-auth/agent@1.10.4

## 1.10.3

### Patch Changes

- @entro-auth/agent@1.10.3

## 1.10.2

### Patch Changes

- @entro-auth/agent@1.10.2

## 1.10.1

### Patch Changes

- @entro-auth/agent@1.10.1

## 1.10.0

### Patch Changes

- @entro-auth/agent@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- Updated dependencies [53d8120]
  - @entro-auth/agent@1.9.0

## 1.8.0

### Minor Changes

- d56566b: The Agent Auth SDK's client and storages are created by factory functions instead of classes: the `AgentAuthClient` class is `createAgentAuthClient(options)`, `MemoryStorage` is `createMemoryStorage()`, `KVStorage` is `createKVStorage(kv, options)`, and the CLI's `FileStorage` is `createFileStorage(dir, encryptionKey)`; call them without `new`. `AgentAuthClient` stays as the client's type, the storages return the `Storage` interface, and `AgentAuthSDKError` is still a class. Methods behave as before and can be destructured or passed as callbacks.
- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

### Patch Changes

- d0cf59e: Provider configs given in `AGENT_AUTH_PROVIDERS` or `AGENT_AUTH_PROVIDERS_FILE` are checked against the `ProviderConfig` type: a config that does not match (a missing `issuer`, `endpoints` or other required field, or a value of the wrong type) is ignored with a warning that names the field, instead of reaching the client unchecked. Unknown fields are kept. An invalid file now falls back to `AGENT_AUTH_PROVIDERS`, as an unreadable one already did.
- 1ad1fbf: `entro-auth-agent --version` and the MCP server's info report the package's version instead of `0.1.0`.
- Updated dependencies [d56566b]
- Updated dependencies [760bc9c]
  - @entro314labs/entro-auth-agent@1.8.0

## 1.8.0-rc.14

### Patch Changes

- @entro314labs/entro-auth-agent@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

### Patch Changes

- Updated dependencies [8014b8a]
  - @entro314labs/entro-auth-agent@1.8.0-rc.13
