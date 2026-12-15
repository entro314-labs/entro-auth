---
"entro-auth": patch
---

A trusted-device cookie now lets only one sign-in skip the second factor before it is rotated. Before, several sign-ins sent at the same moment with the same cookie could all skip the challenge and each receive a new trusted-device cookie.
