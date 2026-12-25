---
"@entro-auth/scim": minor
---

SCIM User and Group endpoints now check the bearer credential and its scope before they look at the media type or read the request body, and requests have size limits. A request without a valid token could make the server read, parse and normalize a body of any size.

The limits, for each PATCH request: 1 MiB, 2,000 operations, 4,000 targets, and 1,024 UTF-16 code units for a path or a pathless attribute name. A body over the size answers with a SCIM `413`, also for a streamed request through `toNodeHandler`; an operation, target or path over its limit answers `400`. HTTP POST and PUT bodies are held to the larger of `patch.maxDocumentBytes` and 1 MiB. Paths and multi-valued attributes are processed in linear time, and a PATCH's changes and a Group's member ownership are checked before locks are taken.

**What to do:**

- If your directory sends larger batches, raise `patch.maxDocumentBytes`, `patch.maxOperations`, `patch.maxTargets` or `patch.maxPathLength`, the new `patch` option of `scim()`.
- For HTTP User and Group writes, `options.hooks.before` and plugins registered before `scim()` now run before the body is read, so they cannot see it: `ctx.body` is `undefined` in those plugins, and in `options.hooks.before` it is an object with no fields, whose first read logs a warning. A hook that needs the parsed body goes in a plugin registered after `scim()`, or in an after hook. Direct `auth.api` calls still pass the body they were given.
