---
"@entro314labs/entro-auth-mcp": minor
---

`mcp()` takes `resourceMetadata` to describe the server in its protected resource metadata document: `resource_name`, `resource_documentation`, `resource_policy_uri` and `resource_tos_uri`. The document the plugin serves had no way to carry them. The fields a client acts on (`resource`, `authorization_servers`, scopes and token rules) still come from the rest of the configuration.
