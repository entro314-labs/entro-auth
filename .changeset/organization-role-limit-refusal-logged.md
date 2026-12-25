---
"entro-auth": patch
---

A permission check refused because the member holds more than 64 distinct roles is now logged with the organization's ID. The caller reads `TOO_MANY_MEMBER_ROLES` and the member cannot fix it, so the log tells whoever runs the server where to remove roles.
