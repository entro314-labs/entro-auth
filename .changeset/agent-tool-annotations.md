---
"@entro-auth/agent": patch
---

The agent tools' MCP annotations now say what each tool does, where every tool used to claim to be read-only: `execute_capability`, `batch_execute_capabilities`, `disconnect_agent`, `rotate_agent_key` and `rotate_host_key` are destructive; `discover_provider` (which stores the provider), `agent_status` (which refreshes stored grants), `connect_agent`, `request_capability`, `reactivate_agent`, `enroll_host` and `claim_agent` change state. The tools still marked read-only now write nothing: `search`, `list_capabilities` and `describe_capability` no longer store a provider discovered for the call or cache capability lists. Each tool also states whether it is idempotent and whether it reaches other services.
