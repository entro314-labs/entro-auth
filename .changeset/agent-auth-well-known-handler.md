---
"@entro-auth/agent-auth": minor
---

`agentConfigurationHandler(auth)` serves your discovery document at the origin root, where agents and the agent directory read it: mount it at `/.well-known/agent-configuration` and it answers `GET` with what `auth.api.getAgentConfiguration()` returns for that request, as JSON with an hour of caching, `HEAD` with the same headers and no body, and other methods with `405`. `agentConfigurationHandler(auth, { listInDirectory: false })` adds `X-Robots-Tag: entro-auth-directory: noindex` (after any `X-Robots-Tag` you pass in `headers`), which asks the agent directory not to list the origin.
