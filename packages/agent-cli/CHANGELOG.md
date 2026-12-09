# @entro314labs/entro-auth-agent-cli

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
