---
"entro-auth": patch
---

`listMembers` and `getFullOrganization` now read members' users in lookups of at most 90 ids. With more than about 100 members, `listMembers` sent every id in one query, which goes over Cloudflare D1's limit of 100 bound parameters.
