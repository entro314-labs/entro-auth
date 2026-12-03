# @entro314labs/entro-auth-agent

Client SDK for the Agent Auth Protocol: an agent's identity and keys, discovering a provider, registering, asking for capabilities and calling them with short-lived signed JWTs. `/tools` turns a provider's capabilities into tool definitions for an LLM. The server side is `@entro314labs/entro-auth-agent-auth`.

There is no default directory of providers yet: a client finds providers by their URL. Pass `directoryUrl` (or `AGENT_AUTH_DIRECTORY_URL` for the CLI) to use one; `https://directory.auth.entro314.com` is where this project's will run.

## Origin

Vendored from [better-auth/agent-auth](https://github.com/better-auth/agent-auth) `packages/sdk` at `e89bd03` (0.6.2), MIT, published there as `@auth/agent`. The license notice is in `LICENSE`. Upstream still develops it: check its commits since `e89bd03` now and then for fixes to cherry-pick (see "Vendored upstream packages" in `BACKLOG.md`).
