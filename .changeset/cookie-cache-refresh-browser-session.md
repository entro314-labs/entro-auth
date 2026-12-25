---
"entro-auth": patch
---

Refreshing the cookie cache (`session.cookieCache.refreshCache`) of a session signed in with `rememberMe: false` no longer turns the cache into a cookie that outlives the browser session.
