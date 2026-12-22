---
"@entro-auth/agent": minor
---

The `search_providers` tool now shows directory results as unverified pointers, and a new `get_directory_listing` tool shows one listing by exact host. Each result leads with its host, then its state, change times and any warning, and carries the provider's own name and description only under `self_declared`, with control and bidirectional characters removed and the length capped; a notice tells the model to confirm the host with the user before calling `discover_provider`. The `search` tool and the server instructions no longer say that capability search covers the directory.
