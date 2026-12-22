---
"entro-auth": patch
---

The organization plugin's declared schema type matches the schema it uses. It listed an `updatedAt` the organization table does not have, left out `metadata`, and had an invitation's `role` as required and its `expiresAt` as optional, where it is the other way round. The tables themselves are unchanged.
