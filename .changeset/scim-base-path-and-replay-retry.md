---
"@entro-auth/scim": patch
---

The SCIM plugin now acts only on paths under the auth handler's `basePath`, matched on segment boundaries; a path of your own that merely contains `/scim/v2/` is left alone. `reconcileSCIMProjection` and `decommissionSCIMConnection` try again, up to three times, when a concurrent SCIM change gets in their way, where they used to fail with an internal error; contention that lasts still answers `409 Conflict`.
