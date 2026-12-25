---
"entro-auth": patch
"@entro-auth/scim": patch
---

A `hooks.before` that reads the body of a SCIM User or Group write is now told so in the log. The body of those requests is read after the bearer token is checked, which is after the hook runs, so a hook that checked the body checked nothing and let the request through without a word. On those routes `ctx.body` is now an object with no fields in place of `undefined`, and the first read from it logs a warning that names the route and says where to move the check. A hook that never reads the body logs nothing, and the request itself is handled as before.

A route says that it reads its own body after the hooks with `metadata.bodyReadAfterHooks: true`; the SCIM plugin sets it on its eight write routes.
