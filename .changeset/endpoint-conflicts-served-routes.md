---
"entro-auth": patch
---

The "Endpoint path conflicts detected!" error is logged only for routes your server answers. It was also logged for a server-only endpoint, which has no route, and for an endpoint that a later plugin replaces under the same key, which is how one plugin overrides another. The message now names only the plugins whose HTTP methods clash, not every plugin that uses the path.
