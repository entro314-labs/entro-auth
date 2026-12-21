---
"@entro-auth/agent": minor
"@entro-auth/agent-cli": minor
---

`disconnectAgent` no longer forgets an agent the server did not revoke: it removes the local connection only once the server has revoked the agent (or has no such agent), and otherwise throws the server's error and keeps the connection, where it used to report success and leave the agent active on the server. `disconnectAgent(id, { localOnly: true })`, and `entro-auth-agent disconnect <agent-id> --local-only`, remove only the local connection.
