---
"@entro314labs/entro-auth-agent": minor
"@entro314labs/entro-auth-agent-cli": minor
"@entro314labs/entro-auth-cli": patch
"@entro314labs/entro-auth-agent-auth": patch
---

The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. Their default directory of providers is `https://directory.auth.entro314.com`, and their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages. The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.
