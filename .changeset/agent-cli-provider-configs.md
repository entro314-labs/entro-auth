---
"@entro314labs/entro-auth-agent-cli": patch
---

Provider configs given in `AGENT_AUTH_PROVIDERS` or `AGENT_AUTH_PROVIDERS_FILE` are checked against the `ProviderConfig` type: a config that does not match (a missing `issuer`, `endpoints` or other required field, or a value of the wrong type) is ignored with a warning that names the field, instead of reaching the client unchecked. Unknown fields are kept. An invalid file now falls back to `AGENT_AUTH_PROVIDERS`, as an unreadable one already did.
