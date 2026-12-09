---
"@entro314labs/entro-auth-agent": minor
"@entro314labs/entro-auth-agent-cli": minor
"@entro314labs/entro-auth-cli": patch
"@entro314labs/entro-auth-agent-auth": patch
---

The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.
