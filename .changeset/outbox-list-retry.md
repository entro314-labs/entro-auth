---
"entro-auth": minor
---

The outbox plugin can now show its events and try failed ones again. `auth.api.listOutboxEvents` lists them by status and topic, a page at a time, and `auth.api.retryOutboxEvents` makes failed events pending again, by id, by topic or all of them, with their attempts counted from the start. Both are for server code only. Before, an event that ran out of attempts could be read and reset only in the database.
