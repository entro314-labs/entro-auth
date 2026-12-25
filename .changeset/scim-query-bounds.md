---
"@entro-auth/scim": patch
---

SCIM `GET` query parameters are bounded and checked before the database is read: `filter` up to 4,096 characters and 10 equality expressions, `startIndex` up to 100,000, and `attributes` or `excludedAttributes` up to 128 paths of 256 characters each, 8,192 characters in all. A request over a bound answers `400` in the SCIM error format. A connection with more than 100,000 resources uses filtered queries to reach the rest.
