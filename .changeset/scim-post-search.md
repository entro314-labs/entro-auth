---
"@entro-auth/scim": minor
---

SCIM Users and Groups now answer `POST /.search` (RFC 7644 §3.4.3): the same query as a GET list, with its parameters in a JSON `SearchRequest` body. A directory that searches this way, to keep long filters out of the URL, was answered `404`. A search is a read: it needs the bearer token's `scim.users.read` or `scim.groups.read` scope, and `POST` to `/.search` grants nothing a GET does not. `sortBy` and `sortOrder` are accepted and ignored, as on a GET list.
