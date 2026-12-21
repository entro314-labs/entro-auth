---
"@entro-auth/agent-cli": minor
---

The `entro-auth-agent` CLI and its MCP server take `--key-algorithm <Ed25519|ML-DSA-44|ML-DSA-65|ML-DSA-87>` to choose the algorithm of the host and agent keys they generate. Without the flag, keys stay Ed25519; an unknown value is refused.
