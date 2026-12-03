# @entro314labs/entro-auth-agent

Client SDK for the Agent Auth Protocol: an agent's identity and keys, discovering a provider, registering, asking for capabilities and calling them with short-lived signed JWTs. `/tools` turns a provider's capabilities into tool definitions for an LLM. The server side is `@entro314labs/entro-auth-agent-auth`.

There is no default directory of providers yet: a client finds providers by their URL. Pass `directoryUrl` (or `AGENT_AUTH_DIRECTORY_URL` for the CLI) to use one; `https://directory.auth.entro314.com` is where this project's will run.
