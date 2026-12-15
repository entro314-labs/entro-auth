---
"@entro-auth/call": patch
---

A throw in a router's `onRequest` or `onResponse` hook now goes through `onError` and the default error handling instead of rejecting the handler, and an error from `onRequest` passes through `onResponse`. `toNodeHandler` answers 400 when a request cannot be built (a malformed `Host` header, the `TRACE` method), passes later failures to Express's `next` when there is one and otherwise answers 500, so a plain `node:http` or Express 4 server no longer crashes. `X-Forwarded-Proto` uses its first value, so a request through several proxies gets a valid URL.
