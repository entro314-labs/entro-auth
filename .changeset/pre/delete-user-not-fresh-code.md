---
"@entro314labs/entro-auth": minor
---

`/delete-user` now answers 403 `SESSION_NOT_FRESH` when no password is given and the session is not fresh. It answered 400 `SESSION_EXPIRED`, a code no other endpoint used for the same condition, so a client could not handle "sign in again first" in one place. A client that matched `SESSION_EXPIRED` on delete should match `SESSION_NOT_FRESH`. The `SESSION_EXPIRED` code stays defined, with its translations, but nothing in the library returns it any more.
