---
"entro-auth": patch
---

The built-in default secret is now refused in production wherever it appears: as `secret` when a `secrets` list is set, as a version in `secrets` or `ENTRO_AUTH_SECRETS`, and when the process also sets `TEST`. Before, those cases started with a secret anyone can read in the source.
