---
"@entro314labs/entro-auth": minor
---

The `outbox` plugin keeps work that follows something the library did until it is done. A hook that failed after the library's write left the two sides apart, and could not say so without failing a request that had succeeded. `auth.api.enqueueOutboxEvent` records an event under an idempotency key, a handler does the work after the response, a failure is retried with a growing wait, and `auth.api.deliverOutbox` runs the retries from a schedule. With it, `accountEvents` sends a refused delivery again under the same `webhook-id`. Events are delivered at least once and in no order; without a database a handler is called once and nothing is kept.
