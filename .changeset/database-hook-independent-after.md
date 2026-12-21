---
"@entro-auth/core": minor
"entro-auth": minor
---

A database `after` hook can now run for every write that committed, whatever another hook does: set `independentAfter: true` (or `{ onError }`) next to it on `create`, `update` or `delete`. Such a hook still runs when an earlier `after` hook threw, for the same write and, in a transaction, for every later write, while the caller still gets that error; its own failure goes to `onError` or the log and never fails the request. Hooks without the option behave as before.
