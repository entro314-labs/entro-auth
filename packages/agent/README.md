# @entro-auth/agent

Client SDK for the Agent Auth Protocol: an agent's identity and keys, discovering a provider, registering, asking for capabilities and calling them with short-lived signed JWTs. `/tools` turns a provider's capabilities into tool definitions for an LLM. The server side is `@entro-auth/agent-auth`.

There is no default directory of providers yet: a client finds providers by their URL. Pass `directoryUrl` (or `AGENT_AUTH_DIRECTORY_URL` for the CLI) to use one; `https://directory.entroauth.com` is where this project's will run.

From 2.3.0, every host and agent JWT the SDK signs names the request it is sent with (`htu`, `htm`, and digests of the body and query, `ath` and `htq`), and a server on `@entro-auth/agent-auth` 2.3.0 refuses JWTs from earlier versions: upgrade the SDK with the server. `disconnectAgent` removes an agent locally only once the server has revoked it, and otherwise throws; `disconnectAgent(id, { localOnly: true })` removes only the local record.
