---
"entro-auth": minor
---

`auth.api.*({ asResponse: true })` now answers an `APIError` thrown by a before hook with a `Response`, carrying its status, body and any cookie the hook set, as it already did for an error the endpoint throws. It used to reject. Calls without `asResponse` still throw, and requests through `auth.handler` still reach `onAPIError`.

If you wrapped `asResponse: true` calls in `try`/`catch` for hook refusals, check the response's status instead.
