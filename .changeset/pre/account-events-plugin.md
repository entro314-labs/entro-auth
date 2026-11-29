---
"@entro314labs/entro-auth": minor
---

An `accountEvents` plugin tells another service when a session ends or an account is deleted. Each event is one signed POST (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`), so a backend that exchanged a token from here for a session of its own can end that session too. A delivery the receiver does not take is logged and never fails the request that caused it.
