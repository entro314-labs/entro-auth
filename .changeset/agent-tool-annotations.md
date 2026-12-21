---
"@entro-auth/agent": patch
---

The agent tools' MCP annotations now say what each tool does, where every tool used to claim to be read-only: `execute_capability`, `batch_execute_capabilities`, `disconnect_agent`, `rotate_agent_key` and `rotate_host_key` are marked destructive; `connect_agent`, `request_capability`, `reactivate_agent`, `enroll_host` and `claim_agent` change state; only the lookups are read-only. Each tool also states whether it is idempotent and whether it reaches other services, so an MCP client can ask the user before the calls that need it.
