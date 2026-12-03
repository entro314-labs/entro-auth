---
"@entro314labs/entro-auth-oauth-provider": patch
---

Refreshing a client registered from a metadata document writes through the guarded single-row primitive. The refresh updated the client with two `where` clauses (its id and the discovery it belongs to) and read the answer to learn whether the row was still there, which `update` does not promise for more than one clause: on an adapter that answers nothing there, such as Prisma, a refresh could report "client no longer exists" for a client that had just been updated. It now uses `incrementOne`, which answers the row or `null` on every adapter.
