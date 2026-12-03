# @entro314labs/entro-auth-agent-cli

## 1.8.0-rc.14

### Patch Changes

- @entro314labs/entro-auth-agent@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

### Patch Changes

- Updated dependencies [8014b8a]
  - @entro314labs/entro-auth-agent@1.8.0-rc.13
