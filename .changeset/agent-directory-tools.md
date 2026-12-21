---
"@entro-auth/agent": minor
---

The `search_providers` tool now shows directory results as unverified pointers, and a new `get_directory_listing` tool shows one listing by exact host. Each result is labelled with its host beside its self-declared name, carries its state, change times and any warning, and comes with a notice telling the model to confirm the host with the user before calling `discover_provider`. The `search` tool and the server instructions no longer say that capability search covers the directory.
