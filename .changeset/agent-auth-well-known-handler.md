---
"@entro-auth/agent-auth": minor
---

`agentConfigurationHandler(auth)` serves your discovery document at the origin root, where agents and the agent directory read it: mount it at `/.well-known/agent-configuration` and it answers what `auth.api.getAgentConfiguration()` returns for that request, as JSON with an hour of caching. `agentConfigurationHandler(auth, { listInDirectory: false })` adds `X-Robots-Tag: entro-auth-directory: noindex`, which asks the agent directory not to list the origin.
