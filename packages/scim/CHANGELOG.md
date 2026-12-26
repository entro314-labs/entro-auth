# @entro-auth/scim

## 2.5.0

### Breaking Changes

- 564f35c: A plugin's before hook now gets an object with no fields as `ctx.body` on a SCIM User or Group write, where it got `undefined`, and its first read from it logs a warning that names the plugin and the route. In 2.4.0 only `options.hooks.before` was given this stand-in, so a plugin that checked the body of a SCIM write checked nothing and nobody was told. The hooks of the plugin that owns the route are given the request as it is, and a hook's `matcher` still sees `undefined`.
  
  **What to do:** a plugin of yours whose before hook tests `ctx.body === undefined` or `!ctx.body` on SCIM routes now finds an empty object there. Do not look for the body in a before hook on those routes: use the SCIM plugin's callbacks or an after hook.

### Minor Changes

- 168e1e5: You can now choose how many members a SCIM Group may hold. Set `groups.maxMembers` in `scim()` when your directory has Groups of more than 1,000 members, which stays the default. To let one PATCH add more than 4,000 members, raise `patch.maxTargets` as well. When a Group is refused for its size, the server log now names the option to raise.

### Patch Changes

- 564f35c: The warning for a `hooks.before` that reads the body of a SCIM write no longer says to move the check to a plugin registered after `scim()`. That advice, also given in the 2.4.0 notes and the SCIM reference, was wrong: the body is read after every before hook has run, so a plugin's before hook sees no body either, wherever the plugin is listed. The warning, the notes and the reference (in English, Greek and Polish) now say what works: refuse or shape a write in the SCIM plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or read the body in an after hook.

## 2.4.0

### Breaking Changes

- 901fd1d: SCIM User and Group endpoints now check the bearer credential and its scope before they look at the media type or read the request body, and requests have size limits. A request without a valid token could make the server read, parse and normalize a body of any size.
  
  The limits, for each PATCH request: 1 MiB, 2,000 operations, 4,000 targets, and 1,024 UTF-16 code units for a path or a pathless attribute name. A body over the size answers with a SCIM `413`, also for a streamed request through `toNodeHandler`; an operation, target or path over its limit answers `400`. HTTP POST and PUT bodies are held to the larger of `patch.maxDocumentBytes` and 1 MiB. Paths and multi-valued attributes are processed in linear time, and a PATCH's changes and a Group's member ownership are checked before locks are taken.
  
  **What to do:**
  
  - If your directory sends larger batches, raise `patch.maxDocumentBytes`, `patch.maxOperations`, `patch.maxTargets` or `patch.maxPathLength`, the new `patch` option of `scim()`.
  - For HTTP User and Group writes, every before hook now runs before the body is read, so none can see it: `ctx.body` is `undefined` in a plugin's before hook, and in `options.hooks.before` it is an object with no fields, whose first read logs a warning. A check on the parsed body goes in the plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or in an after hook. Direct `auth.api` calls still pass the body they were given. _Corrected on 2026-12-25: this entry first said a plugin registered after `scim()` sees the parsed body. It does not._

- 901fd1d: SCIM `GET` query parameters are bounded and checked before the database is read: `filter` up to 4,096 characters and 10 equality expressions, `startIndex` up to 100,000, and `attributes` or `excludedAttributes` up to 128 paths of 256 characters each, 8,192 characters in all. A request over a bound answers `400` in the SCIM error format. A connection with more than 100,000 resources uses filtered queries to reach the rest.

### Minor Changes

- 1d2f934: SCIM collection filters accept `or` between equality expressions, as well as `and`: `userName eq "a@example.com" or emails.value eq "b@example.com"`. Some directories look a person up that way and were answered `invalidFilter`. One filter uses `and` or `or`, not both, and parentheses are still refused.

- c0e6ba9: SCIM Users and Groups now answer `POST /.search` (RFC 7644 §3.4.3): the same query as a GET list, with its parameters in a JSON `SearchRequest` body. A directory that searches this way, to keep long filters out of the URL, was answered `404`. A search is a read: it needs the bearer token's `scim.users.read` or `scim.groups.read` scope, and `POST` to `/.search` grants nothing a GET does not. `sortBy` and `sortOrder` are accepted and ignored, as on a GET list.

### Patch Changes

- 04303cc: A `hooks.before` that reads the body of a SCIM User or Group write is now told so in the log. The body of those requests is read after the bearer token is checked, which is after the hook runs, so a hook that checked the body checked nothing and let the request through without a word. On those routes `ctx.body` is now an object with no fields in place of `undefined`, and the first read from it logs a warning that names the route and says where to move the check. A hook that never reads the body logs nothing, and the request itself is handled as before.
  
  A route says that it reads its own body after the hooks with `metadata.bodyReadAfterHooks: true`; the SCIM plugin sets it on its eight write routes.

- 901fd1d: The SCIM plugin now acts only on paths under the auth handler's `basePath`, matched on segment boundaries; a path of your own that merely contains `/scim/v2/` is left alone. `reconcileSCIMProjection` and `decommissionSCIMConnection` try again, up to three times, when a concurrent SCIM change gets in their way, where they used to fail with an internal error; contention that lasts still answers `409 Conflict`.

- cc3a868: The managed-connection calls (`auth.api.createSCIMManagedConnection` and its siblings) now raise every error with a declared code, exported as `SCIM_ERROR_CODES` and on the plugin as `$ERROR_CODES`: `SCIM_MANAGED_CONNECTION_NOT_FOUND`, `SCIM_MANAGED_CREDENTIAL_LIMIT_REACHED` and ten more. They carried a message only, so code that called them had to compare text. The messages are unchanged.

- 8f7ad8d: `scim()` can be listed in `plugins` by an application that compiles with `exactOptionalPropertyTypes`. Its schema was typed as "the managed connection table, or nothing", which TypeScript does not accept as a plugin schema under that option, so such an application had to cast the plugin.

- 9c1200d: A SCIM request refused by a size limit is now logged, with the `patch` option that raises the limit. The directory that sent the request reads the SCIM error, but whoever runs the server only saw that provisioning had stopped. The warning names the limit that was hit, such as "SCIM PATCH exceeds the maximum of 2000 operations", and the option to raise, such as `patch.maxOperations`.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- a19f0be: New package for SCIM 2.0 provisioning. With the `scim()` plugin, an organization's directory (Okta, Microsoft Entra ID, Google Workspace and others) creates, updates, deactivates and removes its users and groups in your app over `/scim/v2`. A connection authenticates with a bearer credential, either one you configure or one the plugin issues and rotates per organization, and sees only the resources it provisioned. Groups carry directory-owned membership, which you can map to application roles.
