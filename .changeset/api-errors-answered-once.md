---
"entro-auth": patch
---

A throwing plugin hook, a failing rate-limit storage, or a database schema mismatch no longer ends a plain Node server. Such errors now go through `onAPIError` and answer with an error response instead of rejecting `auth.handler`: an `APIError` keeps its status and JSON body, anything else returns an empty 500. With `onAPIError.throw: true` the handler still rejects. Unexpected errors are also reported once, through `onAPIError.onError` when it is set and through the logger otherwise, instead of a second time with `console.error`; with `logger.disabled: true` and no `onAPIError.onError` they are not printed at all.
