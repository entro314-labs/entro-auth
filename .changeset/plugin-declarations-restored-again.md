---
"entro-auth": patch
"@entro-auth/agent-auth": patch
"@entro-auth/ciba": patch
"@entro-auth/cimd": patch
"@entro-auth/expo": patch
"@entro-auth/i18n": patch
"@entro-auth/oauth-provider": patch
---

The plugins' types are back again: 1.10.3 was built by the publish workflow, whose build had the same problem as 1.10.1, and typed the plugins as the bare `EntroAuthPlugin`. Every build now produces the full types. Upgrade from 1.10.3 to 1.10.4.
